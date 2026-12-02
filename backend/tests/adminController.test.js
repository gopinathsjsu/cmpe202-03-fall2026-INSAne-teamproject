const test = require("node:test");
const assert = require("node:assert/strict");

const { stubModule, freshRequire } = require("./helpers");

// Loads adminController with a fake pool. `respond(sql, values)`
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
  stubModule("services/propertyLocationService", {
    queuePropertyLocationUpdate: () => {},
  });
  stubModule("services/propertyNearbyPlacesService", {
    getNearbyPlaces: async () => ({ status: "ready", places: [] }),
  });

  freshRequire("controllers/propertyController");
  return { controller: freshRequire("controllers/adminController"), queries };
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

function inDays(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}

const validListing = {
  title: "Lake House",
  city: "Tahoe",
  state: "California",
  zipCode: "96150",
  price: 250,
  guests: 4,
  bedrooms: 2,
  amenities: ["WiFi"],
  availableFrom: inDays(1),
  availableTo: inDays(60),
  checkInTime: "15:00",
  checkOutTime: "11:00",
};

test("analytics rejects periods other than 30, 60, 90", async () => {
  const { controller, queries } = loadController();
  const res = fakeResponse();

  await controller.getAnalytics({ query: { days: "45" } }, res);

  assert.equal(res.statusCode, 400);
  assert.equal(queries.length, 0);
});

test("analytics returns summary, daily, byZip, and top listings", async () => {
  const { controller, queries } = loadController((sql) => {
    if (sql.includes("generate_series")) return [{ day: "2026-12-01", bookings: 2 }];
    if (sql.includes("WITH listings")) return [{ zip_code: "96150", bookings: 2 }];
    if (sql.includes("LIMIT 5")) return [{ id: "1", title: "Lake House" }];
    return [{ confirmed_bookings: 2 }];
  });
  const res = fakeResponse();

  await controller.getAnalytics({ query: { days: "60" } }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.periodDays, 60);
  assert.equal(res.body.summary.confirmed_bookings, 2);
  assert.equal(res.body.daily.length, 1);
  assert.equal(res.body.byZip[0].zip_code, "96150");
  assert.equal(res.body.topProperties[0].title, "Lake House");
  assert.ok(queries.every((q) => q.values[0] === 60));
});

test("listing properties validates the status filter", async () => {
  const { controller } = loadController();
  const res = fakeResponse();

  await controller.getAllProperties({ query: { status: "deleted" } }, res);

  assert.equal(res.statusCode, 400);
});

test("listing properties passes status and search as parameters", async () => {
  const { controller, queries } = loadController(() => [{ id: "1" }]);
  const res = fakeResponse();

  await controller.getAllProperties(
    { query: { status: "approved", q: " tahoe " } },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(queries[0].values, ["approved", "%tahoe%"]);
});

test("create requires a host owner", async () => {
  const { controller, queries } = loadController();
  const res = fakeResponse();

  await controller.createPropertyAsAdmin({ body: { ...validListing } }, res);

  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /host/i);
  assert.equal(queries.length, 0);
});

test("create refuses an owner who is not a host", async () => {
  const { controller } = loadController((sql) =>
    sql.includes("role = 'host'") ? [] : [{}]
  );
  const res = fakeResponse();

  await controller.createPropertyAsAdmin(
    { body: { ...validListing, hostId: "9" } },
    res
  );

  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /not a host/);
});

test("create inserts an approved listing for the host by default", async () => {
  const { controller, queries } = loadController((sql) =>
    sql.includes("INSERT INTO properties")
      ? [{ id: "50", status: "approved", latitude: null }]
      : [{ id: "2" }]
  );
  const res = fakeResponse();

  await controller.createPropertyAsAdmin(
    { body: { ...validListing, hostId: "2" } },
    res
  );

  assert.equal(res.statusCode, 201);
  const insert = queries.find((q) => q.sql.includes("INSERT INTO properties"));
  assert.equal(insert.values[0], "2");
  assert.equal(insert.values.at(-1), "approved");
});

test("create rejects an invalid status", async () => {
  const { controller } = loadController();
  const res = fakeResponse();

  await controller.createPropertyAsAdmin(
    { body: { ...validListing, hostId: "2", status: "live" } },
    res
  );

  assert.equal(res.statusCode, 400);
});

test("update edits any host's listing and keeps status when none given", async () => {
  const { controller, queries } = loadController((sql) =>
    sql.includes("UPDATE properties")
      ? [{ id: "7", status: "approved", latitude: 1 }]
      : []
  );
  const res = fakeResponse();

  await controller.updatePropertyAsAdmin(
    { params: { id: "7" }, body: { ...validListing } },
    res
  );

  assert.equal(res.statusCode, 200);
  const update = queries.find((q) => q.sql.includes("UPDATE properties"));
  // hostId (18) is null: no ownership filter. status (19) null: unchanged.
  assert.equal(update.values[17], null);
  assert.equal(update.values[18], null);
});

test("update returns 409 when new dates exclude a confirmed booking", async () => {
  const { controller } = loadController((sql) =>
    sql.includes("FROM bookings") ? [{ "?column?": 1 }] : []
  );
  const res = fakeResponse();

  await controller.updatePropertyAsAdmin(
    { params: { id: "7" }, body: { ...validListing } },
    res
  );

  assert.equal(res.statusCode, 409);
});

test("update returns 404 for a missing property", async () => {
  const { controller } = loadController(() => []);
  const res = fakeResponse();

  await controller.updatePropertyAsAdmin(
    { params: { id: "999" }, body: { ...validListing } },
    res
  );

  assert.equal(res.statusCode, 404);
});

test("status change accepts only known statuses", async () => {
  const { controller } = loadController(() => [{ id: "7", status: "rejected" }]);

  const bad = fakeResponse();
  await controller.setPropertyStatus(
    { params: { id: "7" }, body: { status: "hidden" } },
    bad
  );
  assert.equal(bad.statusCode, 400);

  const ok = fakeResponse();
  await controller.setPropertyStatus(
    { params: { id: "7" }, body: { status: "rejected" } },
    ok
  );
  assert.equal(ok.statusCode, 200);
  assert.equal(ok.body.property.status, "rejected");
});

test("delete removes a listing without history", async () => {
  const { controller } = loadController((sql) =>
    sql.startsWith("DELETE") ? [{ id: "7" }] : []
  );
  const res = fakeResponse();

  await controller.deletePropertyAsAdmin({ params: { id: "7" } }, res);

  assert.equal(res.statusCode, 200);
});

test("delete refuses a listing with bookings and suggests hiding it", async () => {
  const { controller } = loadController((sql) =>
    sql.startsWith("DELETE") ? [] : [{ id: "7" }]
  );
  const res = fakeResponse();

  await controller.deletePropertyAsAdmin({ params: { id: "7" } }, res);

  assert.equal(res.statusCode, 409);
  assert.match(res.body.message, /Hide it/);
});

test("delete treats a foreign-key violation as history, not a crash", async () => {
  const fkError = Object.assign(new Error("fk"), { code: "23503" });
  const { controller } = loadController((sql) =>
    sql.startsWith("DELETE") ? fkError : []
  );
  const res = fakeResponse();

  await controller.deletePropertyAsAdmin({ params: { id: "7" } }, res);

  assert.equal(res.statusCode, 409);
});

test("delete returns 404 for a missing property", async () => {
  const { controller } = loadController(() => []);
  const res = fakeResponse();

  await controller.deletePropertyAsAdmin({ params: { id: "7" } }, res);

  assert.equal(res.statusCode, 404);
});
