-- Listings outside the US.
-- country is an ISO 3166-1 alpha-2 code
-- (US, JP, FR, ...). Existing listings are US.
-- Many countries have no state or province,
-- so state becomes optional.

BEGIN;

ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS country CHAR(2) NOT NULL DEFAULT 'US';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'properties_country_check'
      AND conrelid = 'properties'::regclass
  ) THEN
    ALTER TABLE properties
      ADD CONSTRAINT properties_country_check
      CHECK (country ~ '^[A-Z]{2}$');
  END IF;
END $$;

ALTER TABLE properties
  ALTER COLUMN state DROP NOT NULL;

COMMIT;
