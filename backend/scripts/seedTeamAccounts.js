// ==========================================
// SEED TEAM TEST ACCOUNTS (LOCAL DEV ONLY)
//
// Creates the team's shared test logins so the same
// email/password works on every teammate's machine.
// These are fake @example.com accounts for local
// testing only; never reuse these passwords anywhere real.
//
// Safe to run repeatedly: an existing account with
// one of these emails gets its password and role
// reset to the values below.
//
// Usage: npm run seed:accounts
// ==========================================

require("dotenv").config();

const bcrypt = require("bcrypt");
const { pool } = require("../config/db");

const ACCOUNTS = [
  {
    name: "Booking Customer",
    email: "bookingcustomer@example.com",
    password: "Booking12345!",
    role: "customer",
    purpose: "Create and cancel reservations",
  },
  {
    name: "Test Host",
    email: "testhost@example.com",
    password: "Host12345!",
    role: "host",
    purpose: "Main host account (owns the seeded properties)",
  },
  {
    name: "Security Host",
    email: "securityhost@example.com",
    password: "Security12345!",
    role: "host",
    purpose: "Test cross-host authorization",
  },
  {
    name: "New Host",
    email: "newhost@example.com",
    password: "NewHost12345!",
    role: "host",
    purpose: "Test backend host registration",
  },
  {
    name: "Website Host",
    email: "websitehost@example.com",
    password: "WebsiteHost12345!",
    role: "host",
    purpose: "Test host registration through React",
  },
  {
    name: "Test Admin",
    email: "testadmin@example.com",
    password: "Admin12345!",
    role: "admin",
    purpose: "Approve and reject property listings",
  },
];

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed test accounts in production.");
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    for (const account of ACCOUNTS) {
      const passwordHash = await bcrypt.hash(account.password, 12);

      // Keep an existing account's name; only reset its
      // password and role so the shared login works.
      const result = await client.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (email)
           DO UPDATE SET password_hash = EXCLUDED.password_hash,
                         role = EXCLUDED.role
         RETURNING (xmax = 0) AS created`,
        [account.name, account.email, passwordHash, account.role]
      );

      console.log(
        `${result.rows[0].created ? "created" : "updated"}  ${account.role.padEnd(8)} ${account.email}`
      );
    }

    await client.query("COMMIT");
    console.log("Done. Logins are listed at the top of this file.");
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
