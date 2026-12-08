// ==========================================
// DATABASE MIGRATION RUNNER
// Runs every migration in MIGRATIONS that has not been applied yet,
// in order, and records it in the schema_migrations table.
//
// Runs automatically on every backend deploy (see deploy/host-deploy.sh).
// To add a migration: create backend/database/<name>.sql and append
// its file name to the end of MIGRATIONS. Never reorder or rename
// entries that have already been deployed.
//
// Usage: npm run migrate
// ==========================================

const fs = require("fs");
const path = require("path");
const { Client } = require("pg");

const DATABASE_DIR = path.join(__dirname, "..", "database");

const MIGRATIONS = [
  "schema.sql",
  "add_property_location.sql",
  "add_property_schedule.sql",
  "create_reviews.sql",
  "create_messaging.sql",
  "create_support_messaging.sql",
  "create_wishlists.sql",
  "create_property_nearby_places.sql",
  "add_property_country.sql",
  "add_property_photos.sql",
  "create_password_resets.sql",
  "add_google_sign_in.sql",
  "add_support_automated_messages.sql",
];

// Applied by hand before this runner existed. If a database already has
// these tables but no schema_migrations history, they are recorded as
// applied instead of being re-run (schema.sql is not safe to re-run).
const BASELINE = MIGRATIONS.slice(0, 6);

// Data seeds are run by hand, never on deploy.
function isSeedFile(fileName) {
  return fileName.startsWith("seed");
}

// Any arbitrary constant; serializes concurrent deploys on several instances.
const LOCK_KEY = 202020202;

async function migrate(client, log = console.log) {
  await client.query("SELECT pg_advisory_lock($1)", [LOCK_KEY]);

  try {
    const created = await client.query(`
      SELECT to_regclass('public.schema_migrations') IS NULL AS missing,
             to_regclass('public.users') IS NOT NULL AS has_users
    `);
    const { missing, has_users: hasUsers } = created.rows[0];

    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    if (missing && hasUsers) {
      for (const fileName of BASELINE) {
        await client.query(
          "INSERT INTO schema_migrations (filename) VALUES ($1) ON CONFLICT DO NOTHING",
          [fileName]
        );
      }
      log(`Recorded ${BASELINE.length} existing migrations as baseline.`);
    }

    const done = new Set(
      (await client.query("SELECT filename FROM schema_migrations")).rows.map(
        (row) => row.filename
      )
    );

    let applied = 0;

    for (const fileName of MIGRATIONS) {
      if (done.has(fileName)) continue;

      const sql = fs.readFileSync(path.join(DATABASE_DIR, fileName), "utf8");
      log(`Applying ${fileName}...`);
      await client.query(sql);
      await client.query(
        "INSERT INTO schema_migrations (filename) VALUES ($1)",
        [fileName]
      );
      applied += 1;
    }

    log(
      applied
        ? `Applied ${applied} migration(s).`
        : "Database is up to date."
    );

    return applied;
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [LOCK_KEY]);
  }
}

// SQL files in database/ that are neither seeds nor listed in MIGRATIONS.
function unlistedMigrationFiles() {
  return fs
    .readdirSync(DATABASE_DIR)
    .filter((f) => f.endsWith(".sql") && !isSeedFile(f))
    .filter((f) => !MIGRATIONS.includes(f));
}

async function main() {
  const unlisted = unlistedMigrationFiles();
  if (unlisted.length) {
    console.warn(
      `Warning: not in MIGRATIONS, will not run: ${unlisted.join(", ")}`
    );
  }

  // SSL comes from PGSSLMODE in the environment (no-verify on RDS).
  const client = new Client({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  await client.connect();
  try {
    await migrate(client);
  } finally {
    await client.end();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error("Migration failed:", error.message);
    process.exit(1);
  });
}

module.exports = {
  MIGRATIONS,
  BASELINE,
  migrate,
  unlistedMigrationFiles,
};
