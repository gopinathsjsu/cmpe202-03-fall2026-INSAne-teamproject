BEGIN;

-- ==========================================
-- WISHLIST: PROPERTIES A CUSTOMER HAS SAVED
-- ==========================================

CREATE TABLE IF NOT EXISTS wishlist_items (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    user_id BIGINT NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,

    property_id BIGINT NOT NULL
        REFERENCES properties(id) ON DELETE CASCADE,

    created_at TIMESTAMPTZ NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT unique_wishlist_item
        UNIQUE (user_id, property_id)
);

-- The unique constraint already indexes (user_id, property_id),
-- which covers "list my wishlist" lookups.

COMMIT;
