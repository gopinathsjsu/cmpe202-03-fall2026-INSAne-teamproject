const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const {
  MIGRATIONS,
  BASELINE,
  migrate,
  unlistedMigrationFiles,
} = require("../scripts/migrate");

// Minimal fake pg client: records queries and tracks schema_migrations rows.
function fakeClient({ hasMigrationsTable, hasUsers, applied = [] }) {
  const rows = new Set(applied);
  const executed = [];

  return {
    executed,
    rows,
    async query(sql, params = []) {
      if (sql.includes("to_regclass")) {
        return {
          rows: [{ missing: !hasMigrationsTable, has_users: hasUsers }],
        };
      }
      if (sql.startsWith("INSERT INTO schema_migrations")) {
        rows.add(params[0]);
        return { rows: [] };
      }
      if (sql.startsWith("SELECT filename FROM schema_migrations")) {
        return { rows: [...rows].map((filename) => ({ filename })) };
      }
      if (
        sql.includes("pg_advisory") ||
        sql.includes("CREATE TABLE IF NOT EXISTS schema_migrations")
      ) {
        return { rows: [] };
      }
      executed.push(sql);
      return { rows: [] };
    },
  };
}

const quiet = () => {};

test("every listed migration file exists", () => {
  for (const fileName of MIGRATIONS) {
    assert.ok(
      fs.existsSync(path.join(__dirname, "..", "database", fileName)),
      `${fileName} is listed but missing`
    );
  }
});

test("every non-seed SQL file is listed in MIGRATIONS", () => {
  assert.deepEqual(unlistedMigrationFiles(), []);
});

test("fresh database runs all migrations in order", async () => {
  const client = fakeClient({ hasMigrationsTable: false, hasUsers: false });
  const applied = await migrate(client, quiet);

  assert.equal(applied, MIGRATIONS.length);
  assert.deepEqual([...client.rows], MIGRATIONS);
});

test("existing database without history is baselined, then catches up", async () => {
  const client = fakeClient({ hasMigrationsTable: false, hasUsers: true });
  const applied = await migrate(client, quiet);

  assert.equal(applied, MIGRATIONS.length - BASELINE.length);
  assert.equal(client.executed.length, MIGRATIONS.length - BASELINE.length);
  assert.deepEqual([...client.rows].sort(), [...MIGRATIONS].sort());
});

test("up-to-date database applies nothing", async () => {
  const client = fakeClient({
    hasMigrationsTable: true,
    hasUsers: true,
    applied: MIGRATIONS,
  });

  assert.equal(await migrate(client, quiet), 0);
  assert.equal(client.executed.length, 0);
});
