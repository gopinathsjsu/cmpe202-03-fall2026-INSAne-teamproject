// ==========================================
// BACKFILL PROPERTY COORDINATES
// Geocodes every property that has no
// coordinates yet. Safe to run repeatedly.
//
// Usage: npm run geocode
// ==========================================

require("dotenv").config();

const { pool } = require("../config/db");
const {
  hasGoogleKey,
} = require("../services/geocodingService");
const {
  updatePropertyLocation,
} = require("../services/propertyLocationService");

// Pause between requests to stay under rate limits
// (Nominatim allows 1 request per second).
const DELAY_MS = hasGoogleKey() ? 200 : 1100;

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  if (!hasGoogleKey()) {
    console.log(
      "No GOOGLE_MAPS_SERVER_KEY set; using OpenStreetMap."
    );
  }

  const result = await pool.query(
    `SELECT id, title, address, city, state, zip_code, country
     FROM properties
     WHERE latitude IS NULL
     ORDER BY id`
  );

  console.log(
    `Found ${result.rows.length} properties without coordinates.`
  );

  let updated = 0;

  for (const property of result.rows) {
    const coordinates =
      await updatePropertyLocation(property);

    if (coordinates) {
      updated += 1;
      console.log(
        `#${property.id} ${property.title}: ` +
          `${coordinates.latitude}, ${coordinates.longitude}`
      );
    } else {
      console.log(
        `#${property.id} ${property.title}: not found`
      );
    }

    await sleep(DELAY_MS);
  }

  console.log(
    `Done. Updated ${updated} of ${result.rows.length}.`
  );
}

main()
  .catch((error) => {
    console.error("Backfill failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
