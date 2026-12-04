import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { filterByName } from "../src/utils/filterByName.js";

const listing = (id, title) => ({ id, title });
const ids = (list) => list.map((item) => item.id);

const SAMPLE = [
  listing(1, "Downtown San Jose Loft"),
  listing(2, "Pearl District Loft"),
  listing(3, "Santa Cruz Beach House"),
  listing(4, null),
];

describe("filterByName", () => {
  test("matches part of a title, ignoring case", () => {
    assert.deepEqual(ids(filterByName(SAMPLE, "LOFT")), [1, 2]);
  });

  test("ignores extra spaces in the search", () => {
    assert.deepEqual(ids(filterByName(SAMPLE, "  beach   house ")), [3]);
  });

  test("returns every property for blank text", () => {
    assert.deepEqual(ids(filterByName(SAMPLE, "   ")), [1, 2, 3, 4]);
    assert.deepEqual(ids(filterByName(SAMPLE, undefined)), [1, 2, 3, 4]);
  });

  test("returns nothing when no title matches", () => {
    assert.deepEqual(filterByName(SAMPLE, "castle"), []);
  });

  test("does not change the original array", () => {
    const copy = [...SAMPLE];
    filterByName(SAMPLE, "loft");
    assert.deepEqual(SAMPLE, copy);
  });

  test("handles a missing list", () => {
    assert.deepEqual(filterByName(null, "loft"), []);
  });
});
