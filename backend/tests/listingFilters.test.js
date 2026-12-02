const test = require("node:test");
const assert = require("node:assert/strict");

const { stubModule, freshRequire } = require("./helpers");

// Loads the controller with a fake database pool.
function loadController(rows = []) {
  const queries = [];

  stubModule("config/db", {
    pool: {
      query: async (sql, values) => {
        queries.push({ sql, values });
        return { rows };
      },
    },
  });
  stubModule("services/propertyLocationService", {
    queuePropertyLocationUpdate: () => {},
  });
  stubModule("services/propertyNearbyPlacesService", {
    getNearbyPlaces: async () => [],
  });

  return { controller: freshRequire("controllers/propertyController"), queries };
}

function fakeResponse() {
  return {
    statusCode: null,
    body: null,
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

test("buildListingFilters ignores missing and blank values", () => {
  const { controller } = loadController();

  assert.deepEqual(controller.buildListingFilters({}), { conditions: [], values: [] });
  assert.deepEqual(controller.buildListingFilters(undefined), { conditions: [], values: [] });
  assert.deepEqual(
    controller.buildListingFilters({ city: "   ", state: "", zip: "" }),
    { conditions: [], values: [] }
  );
});

test("buildListingFilters ignores values that are not text", () => {
  const { controller } = loadController();
  const result = controller.buildListingFilters({ city: ["Austin", "Dallas"], state: { a: 1 } });

  assert.deepEqual(result, { conditions: [], values: [] });
});

test("buildListingFilters filters by city, ignoring case and spaces", () => {
  const { controller } = loadController();
  const result = controller.buildListingFilters({ city: "  austin " });

  assert.deepEqual(result.values, ["austin"]);
  assert.deepEqual(result.conditions, ["LOWER(city) = LOWER($1)"]);
});

test("buildListingFilters numbers placeholders in order", () => {
  const { controller } = loadController();
  const result = controller.buildListingFilters({ city: "Austin", state: "tx", zip: "78704" });

  assert.deepEqual(result.values, ["Austin", "tx", "78704"]);
  assert.deepEqual(result.conditions, [
    "LOWER(city) = LOWER($1)",
    "LOWER(state) = LOWER($2)",
    "zip_code = $3",
  ]);
});

test("buildListingFilters numbers placeholders when only some filters are set", () => {
  const { controller } = loadController();
  const result = controller.buildListingFilters({ zip: "94108" });

  assert.deepEqual(result.conditions, ["zip_code = $1"]);
});

test("GET properties without filters keeps the original query", async () => {
  const { controller, queries } = loadController([{ id: "1" }]);
  const res = fakeResponse();

  await controller.getApprovedProperties({ query: {} }, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { properties: [{ id: "1" }] });
  assert.deepEqual(queries[0].values, []);
  assert.doesNotMatch(queries[0].sql, /LOWER\(city\)/);
  assert.match(queries[0].sql, /status = 'approved'/);
});

test("GET properties with a city filters in the database", async () => {
  const { controller, queries } = loadController([{ id: "7", city: "Austin" }]);
  const res = fakeResponse();

  await controller.getApprovedProperties({ query: { city: "Austin", state: "TX" } }, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(queries[0].values, ["Austin", "TX"]);
  assert.match(queries[0].sql, /AND LOWER\(city\) = LOWER\(\$1\)/);
  assert.match(queries[0].sql, /AND LOWER\(state\) = LOWER\(\$2\)/);
  assert.match(queries[0].sql, /status = 'approved'/);
});

test("GET properties does not allow SQL through the filter", async () => {
  const { controller, queries } = loadController();
  const res = fakeResponse();
  const attack = "x'; DROP TABLE properties; --";

  await controller.getApprovedProperties({ query: { city: attack } }, res);

  assert.deepEqual(queries[0].values, [attack]);
  assert.doesNotMatch(queries[0].sql, /DROP TABLE/);
});

test("GET properties returns 500 when the query fails", async () => {
  stubModule("config/db", { pool: { query: async () => { throw new Error("down"); } } });
  stubModule("services/propertyLocationService", { queuePropertyLocationUpdate: () => {} });
  stubModule("services/propertyNearbyPlacesService", { getNearbyPlaces: async () => [] });
  const controller = freshRequire("controllers/propertyController");
  const res = fakeResponse();
  const original = console.error;
  console.error = () => {};

  try {
    await controller.getApprovedProperties({ query: { city: "Austin" } }, res);
  } finally {
    console.error = original;
  }

  assert.equal(res.statusCode, 500);
});
