-- Nearby places (hospitals, pharmacies, schools,
-- grocery stores) found automatically from each
-- property's coordinates. Hosts never enter these.

BEGIN;

CREATE TABLE IF NOT EXISTS property_nearby_places (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  property_id BIGINT NOT NULL
    REFERENCES properties(id) ON DELETE CASCADE,
  category VARCHAR(30) NOT NULL,
  name VARCHAR(255) NOT NULL,
  address TEXT,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  distance_miles NUMERIC(5, 1) NOT NULL,
  source VARCHAR(20) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_property_nearby_places_property
  ON property_nearby_places(property_id);

-- When nearby places were last looked up.
-- NULL means never; set even when nothing
-- was found so empty areas are not re-queried
-- on every page view.
ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS nearby_places_updated_at TIMESTAMPTZ;

COMMIT;
