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
  title: "Machiya Townhouse",
  city: "Kyoto",
  price: 180,
  guests: 4,
  bedrooms: 2,
};

test("a listing outside the US needs no state", () => {
  const { validatePropertyBody } = loadController();
  const result = validatePropertyBody({ ...base, country: "jp" });

  assert.equal(result.error, undefined);
  assert.equal(result.values.country, "JP");
  assert.equal(result.values.state, null);
});

test("a listing outside the US accepts local postal codes", () => {
  const { validatePropertyBody } = loadController();

  for (const zipCode of ["605-0862", "75004", "SW1A 1AA", "K1A0B1", "8001"]) {
    const result = validatePropertyBody({ ...base, country: "GB", zipCode });
    assert.equal(result.error, undefined, zipCode);
  }
});

test("a listing outside the US rejects a malformed postal code", () => {
  const { validatePropertyBody } = loadController();

  for (const zipCode of ["1", "12345678901", "75@04", "-7500"]) {
    const result = validatePropertyBody({ ...base, country: "FR", zipCode });
    assert.match(result.error, /Postal code/, zipCode);
  }
});

test("a US listing still needs a state and a 5-digit ZIP", () => {
  const { validatePropertyBody } = loadController();

  assert.match(
    validatePropertyBody({ ...base, city: "Austin", country: "US" }).error,
    /State is required/
  );
  assert.match(
    validatePropertyBody({ ...base, city: "Austin" }).error,
    /State is required/
  );
  assert.match(
    validatePropertyBody({ ...base, city: "Austin", state: "TX", zipCode: "7870" }).error,
    /ZIP code must contain 5 digits/
  );
});

test("a listing with no country keeps the current one on edit", () => {
  const { validatePropertyBody } = loadController();
  const result = validatePropertyBody({ ...base, city: "Austin", state: "TX" });

  assert.equal(result.values.country, null);
});

test("an invalid country code is rejected", () => {
  const { validatePropertyBody } = loadController();

  for (const country of ["USA", "J", 12, "1A"]) {
    assert.match(
      validatePropertyBody({ ...base, country }).error,
      /2-letter country code/,
      String(country)
    );
  }
});

test("listings can be filtered by country", () => {
  const { buildListingFilters } = loadController();

  assert.deepEqual(buildListingFilters({ country: " jp " }), {
    conditions: ["country = UPPER($1)"],
    values: ["jp"],
  });
});
