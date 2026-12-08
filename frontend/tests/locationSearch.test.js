import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  listingMatchesLocation,
  locationTerms,
  placeSearchText,
} from "../src/utils/locationSearch.js";

const CAPE_MAY = { title: "Cape May Cottage", city: "Cape May", state: "New Jersey", zip_code: "08204", country: "US" };
const CAPE_MAY_CODE = { title: "Beach House", city: "Cape May", state: "NJ", zip_code: "08204", country: "US" };
const SAN_JOSE = { title: "san jose state", city: "Sanjose", state: "CA", zip_code: "95112", country: "US" };
const CABIN = { title: "Mountain cabin", city: "Gatlinburg", state: "Tennessee", zip_code: "37738", country: "US" };
const LISBON = { title: "Alfama flat", city: "Lisbon", state: "Lisboa", country: "PT" };

describe("home location search", () => {
  test("city with state and country, the way people type it", () => {
    for (const q of ["Cape May", "Cape May, NJ", "Cape May, NJ, USA", "cape may new jersey", "Cape May, New Jersey, United States"]) {
      assert.ok(listingMatchesLocation(CAPE_MAY, q), q);
      assert.ok(listingMatchesLocation(CAPE_MAY_CODE, q), `${q} (state saved as NJ)`);
    }
  });

  test("state codes and full names find the same listings", () => {
    assert.ok(listingMatchesLocation(CAPE_MAY, "NJ"));
    assert.ok(listingMatchesLocation(CAPE_MAY_CODE, "New Jersey"));
    assert.ok(!listingMatchesLocation(CABIN, "NJ"));
  });

  test("a state saved with the country (\"New Jersey, USA\") still matches NJ", () => {
    const listing = { title: "Themed stay", city: "East Rutherford", state: "New Jersey, USA", country: "US" };
    assert.ok(listingMatchesLocation(listing, "NJ"));
    assert.ok(listingMatchesLocation(listing, "East Rutherford, NJ"));
  });

  test("short words must be whole words: 'ca' is California, not 'cabin'", () => {
    assert.ok(listingMatchesLocation(SAN_JOSE, "ca"));
    assert.ok(!listingMatchesLocation(CABIN, "ca"));
  });

  test("longer words can match part of a word", () => {
    assert.ok(listingMatchesLocation(SAN_JOSE, "san jose"));
    assert.ok(listingMatchesLocation(SAN_JOSE, "San Jose, CA"));
  });

  test("ZIP code and country names work", () => {
    assert.ok(listingMatchesLocation(CAPE_MAY, "08204"));
    assert.ok(listingMatchesLocation(LISBON, "Lisbon, Portugal"));
  });

  test("a wrong place doesn't match", () => {
    assert.ok(!listingMatchesLocation(CAPE_MAY, "Cape May, CA"));
    assert.ok(!listingMatchesLocation(CAPE_MAY, "Malibu"));
  });

  test("an empty search (or just 'USA') matches everything", () => {
    assert.ok(listingMatchesLocation(CABIN, ""));
    assert.deepEqual(locationTerms("USA"), []);
  });

  test("Google place text keeps only city and state", () => {
    assert.equal(placeSearchText("San Jose, CA, USA"), "San Jose, CA");
    assert.equal(placeSearchText("123 Main St, San Jose, CA 95112, USA"), "San Jose, CA");
    assert.equal(placeSearchText("Cape May, NJ, USA"), "Cape May, NJ");
    assert.equal(placeSearchText("Lisbon, Portugal"), "Lisbon");
  });
});
