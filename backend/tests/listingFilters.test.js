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

test("validateAreaQuery ignores a query with no map area", () => {
  const { controller } = loadController();

  assert.deepEqual(controller.validateAreaQuery({}), { values: null });
  assert.deepEqual(controller.validateAreaQuery(undefined), { values: null });
});

test("validateAreaQuery accepts a valid map area", () => {
  const { controller } = loadController();

  assert.deepEqual(
    controller.validateAreaQuery({ north: "38", south: "37", east: "-121", west: "-123" }),
    { values: { north: 38, south: 37, east: -121, west: -123 } }
  );
});

test("validateAreaQuery rejects a partial or invalid map area", () => {
  const { controller } = loadController();
  const bad = [
    { north: "38", south: "37" },
    { north: "38", south: "37", east: "-121", west: "abc" },
    { north: "38", south: "37", east: "-121", west: "" },
    { north: "37", south: "38", east: "-121", west: "-123" },
    { north: "38", south: "37", east: "-121", west: "-121" },
    { north: "95", south: "37", east: "-121", west: "-123" },
    { north: "38", south: "37", east: "190", west: "-123" },
  ];

  for (const query of bad) {
    assert.ok(controller.validateAreaQuery(query).error, JSON.stringify(query));
  }
});

test("GET properties with a map area filters on the rounded coordinates", async () => {
  const { controller, queries } = loadController([{ id: "3" }]);
  const res = fakeResponse();

  await controller.getApprovedProperties(
    { query: { state: "CA", north: "38", south: "37", east: "-121", west: "-123" } },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(queries[0].values, ["CA", 37, 38, -123, -121]);
  assert.match(queries[0].sql, /AND ROUND\(latitude::numeric, 2\) BETWEEN \$2 AND \$3/);
  assert.match(queries[0].sql, /AND ROUND\(longitude::numeric, 2\) BETWEEN \$4 AND \$5/);
});

test("GET properties with a bad map area returns 400 without querying", async () => {
  const { controller, queries } = loadController();
  const res = fakeResponse();

  await controller.getApprovedProperties({ query: { north: "38", south: "37" } }, res);

  assert.equal(res.statusCode, 400);
  assert.equal(queries.length, 0);
});

test("GET properties with a map area across the date line wraps around", async () => {
  const { controller, queries } = loadController([{ id: "4" }]);
  const res = fakeResponse();

  await controller.getApprovedProperties(
    { query: { north: "60", south: "10", east: "-60", west: "150" } },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(queries[0].values, [10, 60, 150, -60]);
  assert.match(
    queries[0].sql,
    /AND \(ROUND\(longitude::numeric, 2\) >= \$3 OR ROUND\(longitude::numeric, 2\) <= \$4\)/
  );
});
