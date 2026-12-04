const { test, describe, beforeEach, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");

const { stubModule, freshRequire, flush } = require("./helpers");

const PROPERTY = {
  id: 7,
  address: "1 Main St",
  city: "Austin",
  state: "TX",
  zip_code: "78701",
  country: "US",
};

let geocodeResult;
let queryResult;
let queries;
let refreshCalls;
let service;

beforeEach(() => {
  geocodeResult = { latitude: 30.27, longitude: -97.74 };
  queryResult = { rows: [{ id: 7 }] };
  queries = [];
  refreshCalls = [];

  mock.method(console, "error", () => {});

  stubModule("config/db.js", {
    pool: {
      query: async (sql, params) => {
        queries.push({ sql, params });

        if (queryResult instanceof Error) {
          throw queryResult;
        }

        return queryResult;
      },
    },
  });
  stubModule("services/geocodingService.js", {
    geocodeAddress: async (location) => {
      queries.push({ geocoded: location });
      return geocodeResult;
    },
  });
  stubModule("services/propertyNearbyPlacesService.js", {
    queueNearbyPlacesRefresh: (property) =>
      refreshCalls.push(property),
  });

  service = freshRequire("services/propertyLocationService.js");
});

afterEach(() => {
  mock.restoreAll();
});

describe("updatePropertyLocation", () => {
  test("geocodes the property address fields", async () => {
    await service.updatePropertyLocation(PROPERTY);

    assert.deepEqual(queries[0].geocoded, {
      address: "1 Main St",
      city: "Austin",
      state: "TX",
      zipCode: "78701",
      country: "US",
    });
  });

  test("stores and returns the coordinates", async () => {
    const result = await service.updatePropertyLocation(PROPERTY);

    assert.deepEqual(result, { latitude: 30.27, longitude: -97.74 });

    const update = queries.find((entry) => entry.sql);
    assert.match(update.sql, /UPDATE properties/);
    assert.deepEqual(update.params, [
      30.27,
      -97.74,
      7,
      "1 Main St",
      "Austin",
      "TX",
      "78701",
      "US",
    ]);
  });

  test("returns null and writes nothing when geocoding finds nothing", async () => {
    geocodeResult = null;

    assert.equal(await service.updatePropertyLocation(PROPERTY), null);
    assert.equal(queries.some((entry) => entry.sql), false);
  });

  test("returns null when the address changed during the lookup", async () => {
    queryResult = { rows: [] };

    assert.equal(await service.updatePropertyLocation(PROPERTY), null);
  });
});

describe("queuePropertyLocationUpdate", () => {
  test("refreshes nearby places once coordinates are saved", async () => {
    service.queuePropertyLocationUpdate(PROPERTY);
    await flush();

    assert.deepEqual(refreshCalls, [
      { id: 7, latitude: 30.27, longitude: -97.74 },
    ]);
  });

  test("does not refresh nearby places when nothing was stored", async () => {
    geocodeResult = null;

    service.queuePropertyLocationUpdate(PROPERTY);
    await flush();

    assert.deepEqual(refreshCalls, []);
  });

  test("logs instead of throwing when the database fails", async () => {
    queryResult = new Error("db down");

    service.queuePropertyLocationUpdate(PROPERTY);
    await flush();

    assert.deepEqual(refreshCalls, []);
    assert.match(
      console.error.mock.calls[0].arguments[1],
      /db down/
    );
  });
});
