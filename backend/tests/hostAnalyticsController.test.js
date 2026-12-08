const test = require("node:test");
const assert = require("node:assert/strict");

const { stubModule, freshRequire } = require("./helpers");

// Loads hostAnalyticsController with a fake pool. `respond(sql, values)`
// returns the rows for each query (default: one empty row).
function loadController(respond = () => [{}]) {
  const queries = [];

  stubModule("config/db", {
    pool: {
      query: async (sql, values) => {
        queries.push({ sql, values });
        const result = respond(sql, values);
        if (result instanceof Error) throw result;
        return { rows: result, rowCount: result.length };
      },
    },
  });

  return {
    controller: freshRequire("controllers/hostAnalyticsController"),
    queries,
  };
}

function fakeResponse() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

const host = { id: 7, role: "host" };

test("host analytics rejects periods other than 30, 60, 90", async () => {
  const { controller, queries } = loadController();
  const res = fakeResponse();

  await controller.getHostAnalytics({ query: { days: "7" }, user: host }, res);

  assert.equal(res.statusCode, 400);
  assert.equal(queries.length, 0);
});

test("host analytics defaults to 30 days", async () => {
  const { controller, queries } = loadController();
  const res = fakeResponse();

  await controller.getHostAnalytics({ query: {}, user: host }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.periodDays, 30);
  assert.ok(queries.every((q) => q.values[0] === 30));
});

test("host analytics only counts the signed-in host's listings", async () => {
  const { controller, queries } = loadController((sql) => {
    if (sql.includes("generate_series")) return [{ day: "2026-12-01", bookings: 1 }];
    if (sql.includes("WITH listings")) return [{ zip_code: "96150", bookings: 1 }];
    if (sql.includes("LEFT JOIN bookings")) return [{ id: "3", title: "Lake House" }];
    return [{ confirmed_bookings: 1, total_listings: 1 }];
  });
  const res = fakeResponse();

  await controller.getHostAnalytics({ query: { days: "90" }, user: host }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.periodDays, 90);
  assert.equal(res.body.summary.confirmed_bookings, 1);
  assert.equal(res.body.daily.length, 1);
  assert.equal(res.body.byZip[0].zip_code, "96150");
  assert.equal(res.body.listings[0].title, "Lake House");
  assert.equal(queries.length, 4);

  for (const { sql, values } of queries) {
    assert.deepEqual(values, [90, 7]);
    assert.match(sql, /host_id = \$2/);
  }
});

test("host analytics returns 500 when the database fails", async () => {
  const { controller } = loadController(() => new Error("db down"));
  const res = fakeResponse();
  const originalError = console.error;
  console.error = () => {};

  try {
    await controller.getHostAnalytics({ query: { days: "60" }, user: host }, res);
  } finally {
    console.error = originalError;
  }

  assert.equal(res.statusCode, 500);
  assert.equal(res.body.message, "Failed to load analytics");
});
