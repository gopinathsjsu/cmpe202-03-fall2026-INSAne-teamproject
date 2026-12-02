const { test, describe, beforeEach, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");

const { stubModule, freshRequire } = require("./helpers");

const PLACES = [
  {
    category: "pharmacy",
    name: "CVS",
    address: "1 A St",
    latitude: 30.1,
    longitude: -97.1,
    distanceMiles: 0.26,
    source: "google",
  },
  {
    category: "school",
    name: "X".repeat(300),
    address: null,
    latitude: 30.2,
    longitude: -97.2,
    distanceMiles: 1.04,
    source: "osm",
  },
];

let property;
let storedRows;
let propertyMoved;
let findError;
let findCalls;
let clientQueries;
let clientReleased;
let service;

beforeEach(() => {
  property = { id: 5, latitude: 30.27, longitude: -97.74, stale: true };
  storedRows = [];
  propertyMoved = false;
  findError = null;
  findCalls = [];
  clientQueries = [];
  clientReleased = 0;

  mock.method(console, "error", () => {});

  const client = {
    query: async (sql, params) => {
      clientQueries.push({ sql: sql.trim().split(/\s+/)[0], params });

      if (/UPDATE properties/.test(sql)) {
        return { rows: propertyMoved ? [] : [{ id: 5 }] };
      }

      return { rows: [] };
    },
    release: () => {
      clientReleased += 1;
    },
  };

  stubModule("config/db.js", {
    pool: {
      connect: async () => client,
      query: async (sql) => {
        if (/FROM properties/.test(sql)) {
          return { rows: property ? [property] : [] };
        }

        return { rows: storedRows };
      },
    },
  });
  stubModule("services/nearbyPlacesService.js", {
    findNearbyPlaces: async (origin) => {
      findCalls.push(origin);

      if (findError) {
        throw findError;
      }

      return PLACES;
    },
  });

  service = freshRequire("services/propertyNearbyPlacesService.js");
});

afterEach(() => {
  mock.restoreAll();
  mock.timers.reset();
});

describe("refreshNearbyPlaces", () => {
  const target = { id: 5, latitude: 30.27, longitude: -97.74 };

  test("looks up places around the coordinates", async () => {
    await service.refreshNearbyPlaces(target);

    assert.deepEqual(findCalls, [
      { latitude: 30.27, longitude: -97.74 },
    ]);
  });

  test("replaces the stored list inside one transaction", async () => {
    assert.equal(await service.refreshNearbyPlaces(target), true);

    assert.deepEqual(
      clientQueries.map((entry) => entry.sql),
      ["BEGIN", "UPDATE", "DELETE", "INSERT", "INSERT", "COMMIT"]
    );
    assert.equal(clientReleased, 1);
  });

  test("rounds distances to one decimal and trims long names", async () => {
    await service.refreshNearbyPlaces(target);

    const inserts = clientQueries.filter((entry) => entry.sql === "INSERT");

    assert.equal(inserts[0].params[6], 0.3);
    assert.equal(inserts[1].params[6], 1);
    assert.equal(inserts[1].params[2].length, 255);
    assert.equal(inserts[0].params[7], "google");
  });

  test("stores nothing when the property moved during the lookup", async () => {
    propertyMoved = true;

    assert.equal(await service.refreshNearbyPlaces(target), false);
    assert.deepEqual(
      clientQueries.map((entry) => entry.sql),
      ["BEGIN", "UPDATE", "ROLLBACK"]
    );
    assert.equal(clientReleased, 1);
  });

  test("rolls back and releases the connection on a database error", async () => {
    const original = require("../config/db").pool.connect;
    require("../config/db").pool.connect = async () => ({
      query: async (sql) => {
        clientQueries.push({ sql: sql.trim().split(/\s+/)[0] });

        if (/UPDATE properties/.test(sql)) {
          throw new Error("write failed");
        }

        return { rows: [] };
      },
      release: () => {
        clientReleased += 1;
      },
    });

    await assert.rejects(service.refreshNearbyPlaces(target), /write failed/);
    assert.equal(clientQueries.at(-1).sql, "ROLLBACK");
    assert.equal(clientReleased, 1);

    require("../config/db").pool.connect = original;
  });

  test("does not touch the database when every provider fails", async () => {
    findError = new Error("providers down");

    await assert.rejects(service.refreshNearbyPlaces(target), /providers down/);
    assert.deepEqual(clientQueries, []);
  });
});

describe("getNearbyPlaces", () => {
  test("reports no_location for an unknown property", async () => {
    property = null;

    assert.deepEqual(await service.getNearbyPlaces(99), {
      status: "no_location",
      places: [],
    });
  });

  test("reports no_location when the property has no coordinates", async () => {
    property = { id: 5, latitude: null, longitude: null, stale: true };

    assert.deepEqual(await service.getNearbyPlaces(5), {
      status: "no_location",
      places: [],
    });
    assert.equal(findCalls.length, 0);
  });

  test("returns the stored list without a lookup when it is fresh", async () => {
    property.stale = false;
    storedRows = [{ category: "pharmacy", name: "CVS" }];

    assert.deepEqual(await service.getNearbyPlaces(5), {
      status: "ok",
      places: storedRows,
    });
    assert.equal(findCalls.length, 0);
  });

  test("refreshes a stale list before answering", async () => {
    storedRows = [{ category: "pharmacy", name: "CVS" }];

    const result = await service.getNearbyPlaces(5);

    assert.equal(result.status, "ok");
    assert.equal(findCalls.length, 1);
  });

  test("reports unavailable when the lookup fails and nothing is stored", async () => {
    findError = new Error("providers down");

    assert.deepEqual(await service.getNearbyPlaces(5), {
      status: "unavailable",
      places: [],
    });
  });

  test("serves the older stored list when the refresh fails", async () => {
    findError = new Error("providers down");
    storedRows = [{ category: "school", name: "Old School" }];

    assert.deepEqual(await service.getNearbyPlaces(5), {
      status: "ok",
      places: storedRows,
    });
  });

  test("answers pending when a slow lookup takes too long", async () => {
    mock.timers.enable({ apis: ["setTimeout"] });

    // Never finishes on its own.
    stubModule("services/nearbyPlacesService.js", {
      findNearbyPlaces: () => new Promise(() => {}),
    });
    service = freshRequire("services/propertyNearbyPlacesService.js");

    const pending = service.getNearbyPlaces(5);

    await new Promise((resolve) => setImmediate(resolve));
    mock.timers.tick(8000);

    assert.deepEqual(await pending, { status: "pending", places: [] });
  });

  test("shares one lookup between simultaneous requests", async () => {
    await Promise.all([
      service.getNearbyPlaces(5),
      service.getNearbyPlaces(5),
      service.getNearbyPlaces(5),
    ]);

    assert.equal(findCalls.length, 1);
  });
});

describe("queueNearbyPlacesRefresh", () => {
  test("runs the lookup in the background", async () => {
    service.queueNearbyPlacesRefresh({
      id: 5,
      latitude: 30.27,
      longitude: -97.74,
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    assert.equal(findCalls.length, 1);
  });

  test("logs instead of throwing when the lookup fails", async () => {
    findError = new Error("providers down");

    service.queueNearbyPlacesRefresh({
      id: 5,
      latitude: 30.27,
      longitude: -97.74,
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    assert.match(console.error.mock.calls[0].arguments[1], /providers down/);
  });
});
