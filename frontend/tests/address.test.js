import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  addressLabels,
  formatLocation,
  isUnitedStates,
  validateAddress,
} from "../src/utils/address.js";
import {
  COUNTRY_OPTIONS,
  countryName,
  isCountryCode,
} from "../src/utils/countries.js";

describe("countries", () => {
  test("names come from the country code", () => {
    assert.equal(countryName("JP"), "Japan");
    assert.equal(countryName("fr"), "France");
    assert.equal(countryName(""), "");
  });

  test("United States is the first option", () => {
    assert.equal(COUNTRY_OPTIONS[0].code, "US");
    assert.ok(COUNTRY_OPTIONS.length > 200);
  });

  test("isCountryCode accepts known codes only", () => {
    assert.equal(isCountryCode("jp"), true);
    assert.equal(isCountryCode("XX"), false);
    assert.equal(isCountryCode("USA"), false);
  });
});

describe("address rules", () => {
  const us = { city: "San Jose", state: "CA", zipCode: "95192", country: "US" };

  test("a missing country counts as the US", () => {
    assert.equal(isUnitedStates(undefined), true);
    assert.equal(isUnitedStates("us"), true);
    assert.equal(isUnitedStates("JP"), false);
  });

  test("US listings need a state and a 5-digit ZIP", () => {
    assert.equal(validateAddress(us), null);
    assert.match(validateAddress({ ...us, state: " " }), /State is required/);
    assert.match(validateAddress({ ...us, zipCode: "9519" }), /5-digit ZIP/);
    assert.match(validateAddress({ ...us, country: undefined, state: "" }), /State/);
  });

  test("other countries need only a city", () => {
    assert.equal(validateAddress({ city: "Kyoto", country: "JP" }), null);
    assert.equal(
      validateAddress({ city: "London", zipCode: "SW1A 1AA", country: "GB" }),
      null
    );
    assert.match(validateAddress({ city: "", country: "JP" }), /City/);
    assert.match(
      validateAddress({ city: "Paris", zipCode: "75@01", country: "FR" }),
      /Postal code/
    );
  });

  test("labels change outside the US", () => {
    assert.equal(addressLabels("US").zipCode, "ZIP Code");
    assert.match(addressLabels("JP").state, /optional/);
  });
});

describe("formatLocation", () => {
  test("US listings look the same as before", () => {
    const listing = { city: "San Jose", state: "CA", zip_code: "95192" };
    assert.equal(formatLocation(listing), "San Jose, CA");
    assert.equal(formatLocation(listing, { withZip: true }), "San Jose, CA 95192");
  });

  test("other countries show the country name", () => {
    assert.equal(formatLocation({ city: "Kyoto", country: "JP" }), "Kyoto, Japan");
    assert.equal(
      formatLocation({ city: "Kyoto", state: "Kyoto", country: "JP" }),
      "Kyoto, Japan"
    );
    assert.equal(
      formatLocation(
        { city: "Paris", state: "Île-de-France", zip_code: "75001", country: "FR" },
        { withZip: true }
      ),
      "Paris, Île-de-France, France 75001"
    );
  });
});
