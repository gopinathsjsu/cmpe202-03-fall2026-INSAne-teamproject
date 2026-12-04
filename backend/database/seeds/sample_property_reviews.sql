-- ==========================================
-- INSANE STAYS
-- DEVELOPMENT-ONLY DEMO REVIEWS
--
-- Creates 10 non-login demo customers,
-- historical demo bookings, and varied
-- reviews for 12 approved properties.
--
-- Preserves all existing reviews.
-- Safe to rerun without duplicating this seed.
-- NEVER run against production.
-- ==========================================
-- ==========================================
-- INSANE STAYS - SAMPLE PROPERTY REVIEWS
-- ==========================================
-- PURPOSE:
-- Creates sample customers, bookings, and
-- reviews with different star ratings (1-5)
--
-- Used to test:
-- 1. Property review ratings
-- 2. Highest Rated sorting
-- 3. Nearby property recommendations
--
-- DEVELOPMENT AND TESTING ONLY
-- Do not run in production
-- ==========================================

BEGIN;

-- Prevent ID collisions with concurrent writes
-- while allocating explicit BIGINT identifiers
LOCK TABLE users, bookings, reviews
IN SHARE ROW EXCLUSIVE MODE;

-- ==========================================
-- 1. CREATE DEMO CUSTOMERS
-- ==========================================
-- These accounts cannot log in:
-- their password hashes are deliberately invalid.
--
-- Using dedicated accounts prevents fictional
-- reviews from appearing under real customers.

WITH missing_users AS (
    SELECT
        slot,
        'seed-review-' ||
            LPAD(slot::text, 2, '0') ||
            '@insanestays.invalid' AS email
    FROM generate_series(1, 10) AS slot
),
numbered AS (
    SELECT
        email,
        ROW_NUMBER() OVER (ORDER BY slot) AS rn
    FROM missing_users m
    WHERE NOT EXISTS (
        SELECT 1
        FROM users u
        WHERE u.email = m.email
    )
)
INSERT INTO users (
    id,
    name,
    email,
    password_hash,
    role
)
OVERRIDING SYSTEM VALUE
SELECT
    (SELECT COALESCE(MAX(id), 0) FROM users)
        + rn,
    'Demo Reviewer ' ||
        SUBSTRING(email FROM 'seed-review-([0-9]+)'),
    email,
    '!DEMO_LOGIN_DISABLED!',
    'customer'
FROM numbered;

-- ==========================================
-- 2. DEFINE PROPERTY RATING DISTRIBUTIONS
-- ==========================================
-- Each array contains individual 1-5 star
-- ratings that produce the desired average.
--
-- Property 1 is intentionally excluded to
-- preserve its existing Skylodge review.

CREATE TEMP TABLE demo_rating_plan
ON COMMIT DROP AS
SELECT
    p.id AS property_id,
    scores.slot::integer AS reviewer_slot,
    scores.rating::smallint AS rating,
    (
        'seed-review-' ||
        LPAD(scores.slot::text, 2, '0') ||
        '@insanestays.invalid'
    ) AS reviewer_email,
    FORMAT(
        'DEMO REVIEW [seed-v1 property=%s slot=%s]: %s',
        p.id,
        scores.slot,
        CASE scores.rating
            WHEN 1 THEN
                'The stay was disappointing and needs major improvements.'
            WHEN 2 THEN
                'The property had some problems and did not meet expectations.'
            WHEN 3 THEN
                'An average stay with both positives and negatives.'
            WHEN 4 THEN
                'A good experience with comfortable accommodations.'
            WHEN 5 THEN
                'An excellent stay that exceeded expectations.'
        END
    ) AS comment
FROM (
    VALUES
      (4, ARRAY[5,5,5,5,5,5,5,4,4,4]),
      (5, ARRAY[2,3,3,4,4]),
      (6, ARRAY[1,2,2,3,4]),
      (7, ARRAY[5,5,5,5,5,5,5,5,5,4]),
      (8, ARRAY[2,3,4,4,5]),
      (9, ARRAY[5,5,5,5,5,4,4,4,4,4]),
      (10, ARRAY[1,1,2,2,3]),
      (11, ARRAY[3,3,3,4,4,4,4,4,5,5]),
      (12, ARRAY[1,2,2,2,3,3,3,3,4,4]),
      (13, ARRAY[2,3,3,4,5]),
      (14, ARRAY[1,2,2,3,3]),
      (15, ARRAY[5,5,5,5,5,5,5,5,4,4])
) AS config(property_id, ratings)
JOIN properties p
    ON p.id = config.property_id
   AND p.status = 'approved'
CROSS JOIN LATERAL UNNEST(config.ratings)
    WITH ORDINALITY AS scores(rating, slot);

-- ==========================================
-- 3. IDENTIFY REVIEWS NOT YET SEEDED
-- ==========================================

CREATE TEMP TABLE demo_pending
ON COMMIT DROP AS
SELECT d.*
FROM demo_rating_plan d
WHERE NOT EXISTS (
    SELECT 1
    FROM reviews r
    WHERE r.property_id = d.property_id
      AND r.comment = d.comment
);

-- ==========================================
-- 4. FIND NONOVERLAPPING BOOKING DATES
-- ==========================================
-- Use two-night stays spaced three days apart.
-- Choose from historical 2026 development dates.
--
-- Existing confirmed bookings are excluded.
-- Each property receives a separate schedule.

CREATE TEMP TABLE demo_available_dates
ON COMMIT DROP AS
WITH candidate_dates AS (
    SELECT
        p.property_id,
        gs.start_date::date AS check_in,
        (gs.start_date::date + 2) AS check_out
    FROM (
        SELECT DISTINCT property_id
        FROM demo_rating_plan
    ) p
    CROSS JOIN LATERAL GENERATE_SERIES(
        TIMESTAMP '2026-01-01',
        TIMESTAMP '2026-10-01',
        INTERVAL '3 days'
    ) AS gs(start_date)
),
available AS (
    SELECT
        c.*,
        ROW_NUMBER() OVER (
            PARTITION BY c.property_id
            ORDER BY c.check_in
        )::integer AS slot
    FROM candidate_dates c
    WHERE NOT EXISTS (
        SELECT 1
        FROM bookings b
        WHERE b.property_id = c.property_id
          AND b.status = 'confirmed'
          AND b.check_in < c.check_out
          AND b.check_out > c.check_in
    )
)
SELECT *
FROM available
WHERE slot <= 10;

-- ==========================================
-- 5. PREPARE NEW BOOKING RECORDS
-- ==========================================

CREATE TEMP TABLE demo_bookings_to_insert
ON COMMIT DROP AS
SELECT
    (
        (SELECT COALESCE(MAX(id), 0) FROM bookings)
        + ROW_NUMBER() OVER (
            ORDER BY d.property_id, d.reviewer_slot
        )
    )::bigint AS booking_id,

    u.id AS user_id,
    d.property_id,
    d.reviewer_slot,
    d.rating,
    d.comment,
    dates.check_in,
    dates.check_out,
    p.price_per_night * 2 AS total_price
FROM demo_pending d
JOIN users u
    ON u.email = d.reviewer_email
   AND u.role = 'customer'
JOIN properties p
    ON p.id = d.property_id
JOIN demo_available_dates dates
    ON dates.property_id = d.property_id
   AND dates.slot = d.reviewer_slot;

-- Verify that every pending review has
-- a valid customer and booking date.
DO $$
BEGIN
    IF (
        SELECT COUNT(*) FROM demo_pending
    ) <> (
        SELECT COUNT(*) FROM demo_bookings_to_insert
    ) THEN
        RAISE EXCEPTION
            'Demo seed could not allocate all bookings. Transaction aborted.';
    END IF;
END;
$$;

-- ==========================================
-- 6. INSERT DEMO BOOKINGS
-- ==========================================

INSERT INTO bookings (
    id,
    user_id,
    property_id,
    check_in,
    check_out,
    guests,
    total_price,
    status
)
OVERRIDING SYSTEM VALUE
SELECT
    booking_id,
    user_id,
    property_id,
    check_in,
    check_out,
    1,
    total_price,
    'confirmed'
FROM demo_bookings_to_insert;

-- ==========================================
-- 7. INSERT DEMO REVIEWS
-- ==========================================

WITH numbered AS (
    SELECT
        (
            (SELECT COALESCE(MAX(id), 0) FROM reviews)
            + ROW_NUMBER() OVER (
                ORDER BY property_id, reviewer_slot
            )
        )::bigint AS review_id,
        *
    FROM demo_bookings_to_insert
)
INSERT INTO reviews (
    id,
    booking_id,
    user_id,
    property_id,
    rating,
    comment
)
OVERRIDING SYSTEM VALUE
SELECT
    review_id,
    booking_id,
    user_id,
    property_id,
    rating,
    comment
FROM numbered;

COMMIT;

-- ==========================================
-- 8. VERIFY PROPERTY RATING RESULTS
-- ==========================================

SELECT
    p.id,
    p.title,
    ROUND(AVG(r.rating)::numeric, 1)
        AS average_rating,
    COUNT(r.id)::integer AS review_count
FROM properties p
LEFT JOIN reviews r
    ON r.property_id = p.id
WHERE p.status = 'approved'
GROUP BY p.id, p.title
ORDER BY
    average_rating DESC NULLS LAST,
    review_count DESC,
    p.id;

-- ==========================================
-- 9. VERIFY NUMBER OF SEEDED REVIEWS
-- ==========================================

SELECT COUNT(*) AS seeded_review_count
FROM reviews
WHERE comment LIKE 'DEMO REVIEW [seed-v1%';
