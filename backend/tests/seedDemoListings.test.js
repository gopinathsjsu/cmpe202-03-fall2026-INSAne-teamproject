const test = require("node:test");
const assert = require("node:assert/strict");

const { DEMO_HOST, DEMO_LISTINGS, validateListing } = require("../scripts/demoListings");
const { seedDemoListings } = require("../scripts/seedDemoListings");

// Fake pool that remembers users and properties in memory.
function fakePool({ existingHost = false, existingTitles = [] } = {}) {
  const state = { queries: [], users: [], properties: [] };

  if (existingHost) state.users.push({ id: 7, email: DEMO_HOST.email });
  existingTitles.forEach((title) => state.properties.push({ title, host_id: 7 }));

  return {
    state,
    async query(sql, params = []) {
      state.queries.push({ sql, params });

      if (sql.includes("FROM users")) {
        return { rows: state.users.filter((u) => u.email === params[0]).map((u) => ({ id: u.id })) };
      }

      if (sql.includes("INSERT INTO users")) {
        const user = { id: 7, email: params[1], hash: params[2] };
        state.users.push(user);
        return { rows: [{ id: user.id }] };
      }

      if (sql.includes("FROM properties")) {
        return {
          rows: state.properties
            .filter((p) => p.host_id === params[0] && p.title === params[1])
            .map((p, i) => ({ id: i + 1 })),
        };
      }

      if (sql.includes("INSERT INTO properties")) {
        const row = { id: state.properties.length + 100, title: params[1], host_id: params[0], params };
        state.properties.push(row);
        return { rows: [{ id: row.id, address: params[3], city: params[4], state: params[5], zip_code: params[6] }] };
      }

      throw new Error(`Unexpected query: ${sql}`);
    },
  };
}

const run = (pool, extra = {}) =>
  seedDemoListings({
    pool,
    hashPassword: async (p) => `hashed:${p}`,
    geocodeProperty: async () => ({ latitude: 1, longitude: 2 }),
    now: new Date("2026-01-01T00:00:00Z"),
    ...extra,
  });

test("demo data: every listing is valid", () => {
  const problems = DEMO_LISTINGS.flatMap(validateListing);
  assert.deepEqual(problems, []);
});

test("demo data: has several listings with unique titles", () => {
  assert.ok(DEMO_LISTINGS.length >= 10);
  const titles = DEMO_LISTINGS.map((l) => l.title);
  assert.equal(new Set(titles).size, titles.length);
});

test("demo data: prices cover budget, mid-range and premium", () => {
  const prices = DEMO_LISTINGS.map((l) => l.price);
  assert.ok(prices.some((p) => p < 100));
  assert.ok(prices.some((p) => p >= 100 && p < 200));
  assert.ok(prices.some((p) => p >= 200));
});

test("validateListing reports each bad field", () => {
  const problems = validateListing({
    title: "",
    description: "x",
    address: "1 Main",
    city: "Town",
    state: "California",
    zipCode: "123",
    price: 0,
    guests: 0,
    bedrooms: -1,
    amenities: [],
  });
  assert.equal(problems.length, 7);
});

test("validateListing handles a missing listing", () => {
  assert.ok(validateListing(undefined).length > 0);
});

test("seed creates the host and inserts every listing", async () => {
  const pool = fakePool();
  const summary = await run(pool);

  assert.equal(summary.hostCreated, true);
  assert.equal(summary.inserted, DEMO_LISTINGS.length);
  assert.equal(summary.skipped, 0);
  assert.equal(summary.geocoded, DEMO_LISTINGS.length);
  assert.equal(pool.state.users[0].hash, `hashed:${DEMO_HOST.password}`);
});

test("seed is safe to run twice", async () => {
  const pool = fakePool();
  await run(pool);
  const second = await run(pool);

  assert.equal(second.hostCreated, false);
  assert.equal(second.inserted, 0);
  assert.equal(second.skipped, DEMO_LISTINGS.length);
  assert.equal(pool.state.properties.length, DEMO_LISTINGS.length);
});

test("seed only skips listings that already exist", async () => {
  const pool = fakePool({ existingHost: true, existingTitles: [DEMO_LISTINGS[0].title] });
  const summary = await run(pool);

  assert.equal(summary.skipped, 1);
  assert.equal(summary.inserted, DEMO_LISTINGS.length - 1);
  assert.equal(summary.hostCreated, false);
});

test("seed inserts approved listings with a one year availability window", async () => {
  const pool = fakePool();
  await run(pool);

  const insert = pool.state.queries.find((q) => q.sql.includes("INSERT INTO properties"));
  assert.match(insert.sql, /'approved'/);
  assert.equal(insert.params[11], DEMO_HOST.email);
  assert.equal(insert.params[12], "2026-01-01");
  assert.equal(insert.params[13], "2027-01-01");
  assert.deepEqual(JSON.parse(insert.params[10]), DEMO_LISTINGS[0].amenities);
});

test("seed counts listings that could not be located", async () => {
  const pool = fakePool();
  const logs = [];
  const summary = await run(pool, {
    geocodeProperty: async () => null,
    log: (m) => logs.push(m),
  });

  assert.equal(summary.inserted, DEMO_LISTINGS.length);
  assert.equal(summary.geocoded, 0);
  assert.ok(logs[0].includes("no location found"));
});

test("seed refuses invalid data before touching the database", async () => {
  const pool = fakePool();
  await assert.rejects(
    run(pool, { listings: [{ title: "Bad" }] }),
    /Invalid demo data/
  );
  assert.equal(pool.state.queries.length, 0);
});

test("seed waits between listings when a delay is set", async () => {
  const pool = fakePool();
  const start = Date.now();
  await run(pool, { listings: DEMO_LISTINGS.slice(0, 2), delayMs: 20 });
  assert.ok(Date.now() - start >= 35);
});
