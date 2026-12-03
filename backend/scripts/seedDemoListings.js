// ==========================================
// SEED DEMO LISTINGS (LOCAL DEV ONLY)
//
// Creates a demo host and a set of approved US
// listings, then looks up each listing's
// coordinates so maps and distance search work.
//
// Safe to run repeatedly: listings that already
// exist for the demo host are skipped.
//
// Usage: npm run seed:listings
//
// Demo host login:
//   demo.host@insanestays.test
//   Password: DemoPass123!
//
// Nearby places (hospitals, pharmacies, ...) are
// looked up the first time each listing is viewed.
// ==========================================

const { DEMO_HOST, DEMO_LISTINGS, validateListing } = require("./demoListings");

const DAY_MS = 24 * 60 * 60 * 1000;
const AVAILABLE_DAYS = 365;

const toDateString = (date) => date.toISOString().slice(0, 10);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ==========================================
// SEED
// Dependencies are passed in so the logic can be
// tested without a database or network.
// ==========================================
async function seedDemoListings({
  pool,
  hashPassword,
  geocodeProperty,
  listings = DEMO_LISTINGS,
  host = DEMO_HOST,
  now = new Date(),
  delayMs = 0,
  log = () => {},
}) {
  const problems = listings.flatMap(validateListing);

  if (problems.length > 0) {
    throw new Error(`Invalid demo data:\n${problems.join("\n")}`);
  }

  const summary = { hostCreated: false, inserted: 0, skipped: 0, geocoded: 0 };

  // Demo host
  let hostId;
  const existing = await pool.query(
    "SELECT id FROM users WHERE email = $1",
    [host.email]
  );

  if (existing.rows.length > 0) {
    hostId = existing.rows[0].id;
  } else {
    const created = await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'host')
       RETURNING id`,
      [host.name, host.email, await hashPassword(host.password)]
    );

    hostId = created.rows[0].id;
    summary.hostCreated = true;
  }

  const availableFrom = toDateString(now);
  const availableTo = toDateString(new Date(now.getTime() + AVAILABLE_DAYS * DAY_MS));

  // Listings
  for (const listing of listings) {
    const found = await pool.query(
      "SELECT id FROM properties WHERE host_id = $1 AND title = $2",
      [hostId, listing.title]
    );

    if (found.rows.length > 0) {
      // Add a photo to listings seeded before photos existed.
      await pool.query(
        "UPDATE properties SET image_url = $1 WHERE id = $2 AND image_url IS NULL",
        [listing.imageUrl, found.rows[0].id]
      );

      summary.skipped += 1;
      log(`skipped (already exists): ${listing.title}`);
      continue;
    }

    const inserted = await pool.query(
      `INSERT INTO properties (
         host_id, title, description, address, city, state, zip_code,
         price_per_night, max_guests, bedrooms, amenities, status,
         contact_info, available_from, available_to,
         check_in_time, check_out_time, image_url, country
       )
       VALUES (
         $1, $2, $3, $4, $5, $6, $7,
         $8, $9, $10, $11, 'approved',
         $12, $13, $14, '15:00', '11:00', $15, $16
       )
       RETURNING id, address, city, state, zip_code, country`,
      [
        hostId,
        listing.title,
        listing.description,
        listing.address,
        listing.city,
        listing.state,
        listing.zipCode,
        listing.price,
        listing.guests,
        listing.bedrooms,
        JSON.stringify(listing.amenities),
        host.email,
        availableFrom,
        availableTo,
        listing.imageUrl,
        listing.country || "US",
      ]
    );

    summary.inserted += 1;

    const coordinates = await geocodeProperty(inserted.rows[0]);

    if (coordinates) {
      summary.geocoded += 1;
      log(`added and located: ${listing.title}`);
    } else {
      log(`added, no location found: ${listing.title}`);
    }

    if (delayMs > 0) {
      await sleep(delayMs);
    }
  }

  return summary;
}

// ==========================================
// COMMAND LINE
// ==========================================
async function main() {
  require("dotenv").config();

  const bcrypt = require("bcrypt");
  const { pool } = require("../config/db");
  const { hasGoogleKey } = require("../services/geocodingService");
  const { updatePropertyLocation } = require("../services/propertyLocationService");

  try {
    const summary = await seedDemoListings({
      pool,
      hashPassword: (password) => bcrypt.hash(password, 10),
      geocodeProperty: updatePropertyLocation,
      // OpenStreetMap allows 1 request per second.
      delayMs: hasGoogleKey() ? 200 : 1100,
      log: (message) => console.log(message),
    });

    console.log(
      `Done. Added ${summary.inserted}, skipped ${summary.skipped}, ` +
        `located ${summary.geocoded}.` +
        (summary.hostCreated ? " Created the demo host." : "")
    );
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error("Seeding failed:", error.message);
    process.exitCode = 1;
  });
}

module.exports = { seedDemoListings };
