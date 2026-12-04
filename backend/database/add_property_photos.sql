-- Several photos per listing.
-- image_urls holds every photo in display order.
-- image_url stays the cover photo (the first one),
-- so cards, bookings, and wishlists keep working.

BEGIN;

ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS image_urls TEXT[] NOT NULL DEFAULT '{}';

-- Existing listings start with their single photo.
UPDATE properties
SET image_urls = ARRAY[image_url]
WHERE image_url IS NOT NULL
  AND image_url <> ''
  AND cardinality(image_urls) = 0;

COMMIT;
