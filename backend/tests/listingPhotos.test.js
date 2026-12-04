const test = require("node:test");
const assert = require("node:assert/strict");

const { stubModule, freshRequire } = require("./helpers");

function loadController() {
  stubModule("config/db", { pool: { query: async () => ({ rows: [] }) } });
  stubModule("services/propertyLocationService", {
    queuePropertyLocationUpdate: () => {},
  });
  stubModule("services/propertyNearbyPlacesService", {
    getNearbyPlaces: async () => [],
  });

  return freshRequire("controllers/propertyController");
}

const base = {
  title: "Beach House",
  city: "Santa Cruz",
  state: "CA",
  price: 220,
  guests: 4,
  bedrooms: 2,
};

const photo = (n) => `https://example.com/photo-${n}.jpg`;

test("several photos are kept in order and the first is the cover", () => {
  const { validatePropertyBody } = loadController();
  const result = validatePropertyBody({
    ...base,
    images: [` ${photo(1)} `, photo(2), photo(1), "", photo(3)],
  });

  assert.equal(result.error, undefined);
  assert.deepEqual(result.values.images, [photo(1), photo(2), photo(3)]);
  assert.equal(result.values.image, photo(1));
});

test("an empty photo list clears the cover", () => {
  const { validatePropertyBody } = loadController();
  const result = validatePropertyBody({ ...base, images: [], image: photo(1) });

  assert.deepEqual(result.values.images, []);
  assert.equal(result.values.image, null);
});

test("without images the single image field still works", () => {
  const { validatePropertyBody } = loadController();
  const result = validatePropertyBody({ ...base, image: photo(1) });

  assert.equal(result.values.images, null);
  assert.equal(result.values.image, photo(1));
});

test("photo lists are limited to 10 http(s) URLs", () => {
  const { validatePropertyBody } = loadController();
  const tooMany = Array.from({ length: 11 }, (_, i) => photo(i));

  assert.match(
    validatePropertyBody({ ...base, images: tooMany }).error,
    /at most 10/
  );
  assert.match(
    validatePropertyBody({ ...base, images: ["javascript:alert(1)"] }).error,
    /http\(s\)/
  );
  assert.match(
    validatePropertyBody({ ...base, images: "not-a-list" }).error,
    /array/
  );
});

// ---- host create / update need 4 photos ----

function loadWithPool(respond) {
  const queries = [];

  stubModule("config/db", {
    pool: {
      query: async (sql, values) => {
        queries.push({ sql, values });
        const rows = respond(sql, values);
        return { rows, rowCount: rows.length };
      },
    },
  });
  stubModule("services/propertyLocationService", {
    queuePropertyLocationUpdate: () => {},
  });
  stubModule("services/propertyNearbyPlacesService", {
    getNearbyPlaces: async () => [],
  });

  return {
    controller: freshRequire("controllers/propertyController"),
    queries,
  };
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
  return d.toLocaleDateString("en-CA");
}

const hostListing = {
  ...base,
  state: "CA",
  availableFrom: inDays(1),
  availableTo: inDays(60),
  checkInTime: "15:00",
  checkOutTime: "11:00",
};

const fourPhotos = [1, 2, 3, 4].map(photo);

test("hosts cannot create a listing with fewer than 4 photos", async () => {
  const { controller, queries } = loadWithPool(() => []);
  const res = fakeResponse();

  await controller.createProperty(
    { body: { ...hostListing, images: fourPhotos.slice(0, 3) }, user: { id: 7 } },
    res
  );

  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /at least 4 photos/);
  assert.equal(queries.length, 0);
});

test("hosts can create a listing with 4 photos", async () => {
  const { controller, queries } = loadWithPool((sql) =>
    sql.includes("INSERT INTO properties") ? [{ id: "9", latitude: 1 }] : []
  );
  const res = fakeResponse();

  await controller.createProperty(
    { body: { ...hostListing, images: fourPhotos }, user: { id: 7 } },
    res
  );

  assert.equal(res.statusCode, 201);
  const insert = queries.find((q) => q.sql.includes("INSERT INTO properties"));
  assert.deepEqual(insert.values.at(-2), fourPhotos);
});

test("host edits save photos and go back to review", async () => {
  const { controller, queries } = loadWithPool((sql) =>
    sql.includes("UPDATE properties")
      ? [{ id: "9", status: "pending", latitude: 1 }]
      : []
  );
  const res = fakeResponse();

  await controller.updateProperty(
    {
      params: { id: "9" },
      body: { ...hostListing, images: fourPhotos },
      user: { id: 7 },
    },
    res
  );

  assert.equal(res.statusCode, 200);
  const update = queries.find((q) => q.sql.includes("UPDATE properties"));
  assert.ok(update.values.includes("pending"));
  assert.ok(update.values.includes(7));
  assert.deepEqual(update.values.at(-1), fourPhotos);
});

test("host edits with fewer than 4 photos are rejected", async () => {
  const { controller, queries } = loadWithPool(() => []);
  const res = fakeResponse();

  await controller.updateProperty(
    {
      params: { id: "9" },
      body: { ...hostListing, images: [photo(1)] },
      user: { id: 7 },
    },
    res
  );

  assert.equal(res.statusCode, 400);
  assert.equal(queries.length, 0);
});
