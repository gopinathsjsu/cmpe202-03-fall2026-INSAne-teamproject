// ==========================================
// SEED DEMO BOOKINGS (LOCAL DEV ONLY)
//
// Gives the main demo guest (Alex Rivera, created
// by `npm run seed:messages`) a history of past
// stays, a few with reviews, plus one cancellation.
//
// Also creates upcoming bookings that are stamped as
// made "today" (refreshed on every run), so listings
// show a "Booked N times today" count in the demo.
//
// Usage: npm run seed:bookings
//
// To also give YOUR existing customer account
// its own set of past bookings:
//   npm run seed:bookings -- --for you@example.com
//
// Dates are fixed calendar dates (not "N days ago"),
// so re-running never creates duplicates: a booking
// for the same guest, property and check-in date is
// skipped. Your account's existing bookings are
// never changed or deleted.
// ==========================================

require("dotenv").config();

const { pool } = require("../config/db");

const DEMO_GUEST_EMAIL = "alex.rivera@insanestays.test";

// The --for account gets the same stays shifted this
// many days earlier, so they never overlap the demo
// guest's confirmed bookings on the same property.
const TARGET_SHIFT_DAYS = 7;

// [property title fragment, check-in, nights, guests, status, review?]
const BOOKINGS = [
  {
    property: "Cardboard Castle",
    checkIn: "2026-11-20",
    nights: 2,
    guests: 1,
  },
  {
    property: "Shreks Swamp",
    checkIn: "2026-10-09",
    nights: 3,
    guests: 2,
    review: {
      rating: 5,
      comment:
        "Absolutely loved it. The swamp cottage was cozy, quirky and spotless, and the host was super responsive. Would stay again!",
    },
  },
  {
    property: "Haunted Mansion",
    checkIn: "2026-09-25",
    nights: 2,
    guests: 4,
    status: "cancelled",
  },
  {
    property: "Medieval Castle",
    checkIn: "2026-08-14",
    nights: 4,
    guests: 2,
    review: {
      rating: 4,
      comment:
        "Stunning castle and great fireplaces. Bedrooms were a bit chilly in the mornings but the views made up for it.",
    },
  },
  {
    property: "Wadi Rum",
    checkIn: "2026-06-20",
    nights: 3,
    guests: 2,
  },
  {
    property: "Gingerbread",
    checkIn: "2026-04-03",
    nights: 3,
    guests: 3,
  },
  {
    property: "Ghost Town",
    checkIn: "2026-02-13",
    nights: 2,
    guests: 2,
    review: {
      rating: 3,
      comment:
        "Fun, unique stay with great stargazing, but the cabin was dustier than expected and the water pressure was low.",
    },
  },
];

// Upcoming stays from the demo guests (created by
// `npm run seed:messages`). Their created_at is reset
// to now on every run so they count as booked today.
const TODAY_BOOKINGS = [
  { guest: "alex.rivera@insanestays.test", property: "Shreks Swamp", checkIn: "2027-01-08", nights: 3, guests: 2 },
  { guest: "maria.lopez@insanestays.test", property: "Shreks Swamp", checkIn: "2027-01-15", nights: 2, guests: 2 },
  { guest: "james.carter@insanestays.test", property: "Shreks Swamp", checkIn: "2027-02-05", nights: 4, guests: 3 },
  { guest: "priya.shah@insanestays.test", property: "Underwater Ocean", checkIn: "2027-01-20", nights: 3, guests: 2 },
  { guest: "daniel.kim@insanestays.test", property: "Underwater Ocean", checkIn: "2027-03-01", nights: 2, guests: 2 },
  { guest: "maria.lopez@insanestays.test", property: "Haunted Mansion", checkIn: "2027-02-12", nights: 2, guests: 4 },
  { guest: "daniel.kim@insanestays.test", property: "Medieval Castle", checkIn: "2027-01-29", nights: 3, guests: 2 },
];

function addDays(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function getTargetEmail() {
  const index = process.argv.indexOf("--for");

  if (index === -1) return null;

  const email = process.argv[index + 1];

  if (!email || email.startsWith("--")) {
    throw new Error("Usage: npm run seed:bookings -- --for you@example.com");
  }

  return email.trim().toLowerCase();
}

async function findCustomer(client, email) {
  const result = await client.query(
    "SELECT id, role FROM users WHERE LOWER(email) = $1",
    [email]
  );

  const user = result.rows[0];

  if (!user) {
    throw new Error(`No account found for ${email}.`);
  }

  if (user.role !== "customer") {
    throw new Error(`${email} is a ${user.role}; bookings need a customer account.`);
  }

  return user.id;
}

async function findProperty(client, titleFragment) {
  const result = await client.query(
    `SELECT id, price_per_night, max_guests
     FROM properties
     WHERE title ILIKE $1 AND status = 'approved'
     ORDER BY id
     LIMIT 1`,
    [`%${titleFragment}%`]
  );

  return result.rows[0] || null;
}

async function seedFor(client, userId, shiftDays) {
  let bookings = 0;
  let reviews = 0;

  for (const item of BOOKINGS) {
    const property = await findProperty(client, item.property);

    if (!property) {
      console.warn(`Skipping: no approved property matching "${item.property}".`);
      continue;
    }

    const checkIn = addDays(item.checkIn, -shiftDays);
    const checkOut = addDays(checkIn, item.nights);
    const guests = Math.min(item.guests, property.max_guests);
    const total = (Number(property.price_per_night) * item.nights).toFixed(2);

    const existing = await client.query(
      `SELECT id FROM bookings
       WHERE user_id = $1 AND property_id = $2 AND check_in = $3`,
      [userId, property.id, checkIn]
    );

    if (existing.rows.length) continue;

    // Booked about a month before the stay.
    const bookedAt = new Date(`${addDays(checkIn, -30)}T18:00:00Z`);

    const inserted = await client.query(
      `INSERT INTO bookings
         (user_id, property_id, check_in, check_out, guests,
          total_price, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id`,
      [
        userId,
        property.id,
        checkIn,
        checkOut,
        guests,
        total,
        item.status || "confirmed",
        bookedAt,
      ]
    );

    bookings += 1;

    if (item.review) {
      const reviewedAt = new Date(`${addDays(checkOut, 2)}T17:00:00Z`);

      await client.query(
        `INSERT INTO reviews
           (booking_id, user_id, property_id, rating, comment,
            created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $6)
         ON CONFLICT (booking_id) DO NOTHING`,
        [
          inserted.rows[0].id,
          userId,
          property.id,
          item.review.rating,
          item.review.comment,
          reviewedAt,
        ]
      );

      reviews += 1;
    }
  }

  return { bookings, reviews };
}

async function seedTodayBookings(client) {
  let created = 0;
  let refreshed = 0;

  for (const item of TODAY_BOOKINGS) {
    const user = await client.query(
      "SELECT id FROM users WHERE LOWER(email) = $1 AND role = 'customer'",
      [item.guest]
    );

    if (!user.rows.length) {
      console.warn(
        `Skipping today's booking: ${item.guest} not found (run seed:messages first).`
      );
      continue;
    }

    const property = await findProperty(client, item.property);

    if (!property) {
      console.warn(`Skipping: no approved property matching "${item.property}".`);
      continue;
    }

    const userId = user.rows[0].id;
    const checkOut = addDays(item.checkIn, item.nights);

    // Already there from an earlier run: just re-stamp it as today.
    const updated = await client.query(
      `UPDATE bookings
       SET created_at = NOW()
       WHERE user_id = $1 AND property_id = $2 AND check_in = $3
       RETURNING id`,
      [userId, property.id, item.checkIn]
    );

    if (updated.rows.length) {
      refreshed += 1;
      continue;
    }

    await client.query(
      `INSERT INTO bookings
         (user_id, property_id, check_in, check_out, guests,
          total_price, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'confirmed', NOW())`,
      [
        userId,
        property.id,
        item.checkIn,
        checkOut,
        Math.min(item.guests, property.max_guests),
        (Number(property.price_per_night) * item.nights).toFixed(2),
      ]
    );

    created += 1;
  }

  return { created, refreshed };
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed demo data in production.");
  }

  const targetEmail = getTargetEmail();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    let demoGuestId = null;

    try {
      demoGuestId = await findCustomer(client, DEMO_GUEST_EMAIL);
    } catch {
      console.warn(
        "Demo guest not found; run `npm run seed:messages` first to create it."
      );
    }

    if (demoGuestId) {
      const added = await seedFor(client, demoGuestId, 0);
      console.log(
        `Demo guest: added ${added.bookings} bookings and ${added.reviews} reviews.`
      );
    }

    const today = await seedTodayBookings(client);
    console.log(
      `Booked today: ${today.created} new, ${today.refreshed} re-stamped as today.`
    );

    if (targetEmail) {
      const targetId = await findCustomer(client, targetEmail);
      const added = await seedFor(client, targetId, TARGET_SHIFT_DAYS);
      console.log(
        `${targetEmail}: added ${added.bookings} bookings and ${added.reviews} reviews.`
      );
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Seeding failed:", error.message);
  process.exitCode = 1;
});
