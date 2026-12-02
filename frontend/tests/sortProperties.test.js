import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  SORT_OPTIONS,
  sortProperties,
} from "../src/utils/sortProperties.js";

const listing = (id, price) => ({ id, price_per_night: price });
const ids = (list) => list.map((item) => item.id);

const SAMPLE = [
  listing(1, 140),
  listing(2, "90.50"),
  listing(3, 260),
  listing(4, 120),
];

describe("sortProperties", () => {
  test("sorts cheapest first", () => {
    assert.deepEqual(ids(sortProperties(SAMPLE, "price-asc")), [2, 4, 1, 3]);
  });

  test("sorts most expensive first", () => {
    assert.deepEqual(ids(sortProperties(SAMPLE, "price-desc")), [3, 1, 4, 2]);
  });

  test("keeps the original order for the default option", () => {
    assert.deepEqual(ids(sortProperties(SAMPLE, "default")), [1, 2, 3, 4]);
  });

  test("keeps the original order for an unknown option", () => {
    assert.deepEqual(ids(sortProperties(SAMPLE, "rating")), [1, 2, 3, 4]);
    assert.deepEqual(ids(sortProperties(SAMPLE)), [1, 2, 3, 4]);
  });

  test("does not change the array it is given", () => {
    const original = [...SAMPLE];

    const sorted = sortProperties(SAMPLE, "price-asc");

    assert.deepEqual(SAMPLE, original);
    assert.notEqual(sorted, SAMPLE);
  });

  test("returns a new array even when not sorting", () => {
    assert.notEqual(sortProperties(SAMPLE, "default"), SAMPLE);
  });

  test("keeps equal prices in their original order", () => {
    const tied = [listing(1, 100), listing(2, 100), listing(3, 100)];

    assert.deepEqual(ids(sortProperties(tied, "price-asc")), [1, 2, 3]);
    assert.deepEqual(ids(sortProperties(tied, "price-desc")), [1, 2, 3]);
  });

  test("puts listings with no usable price last in both directions", () => {
    const messy = [
      listing(1, null),
      listing(2, 200),
      listing(3, "abc"),
      listing(4, 50),
      listing(5, undefined),
    ];

    assert.deepEqual(ids(sortProperties(messy, "price-asc")), [4, 2, 1, 3, 5]);
    assert.deepEqual(ids(sortProperties(messy, "price-desc")), [2, 4, 1, 3, 5]);
  });

  test("does not treat an empty price as free", () => {
    const list = [listing(1, ""), listing(2, null), listing(3, 75)];

    assert.deepEqual(ids(sortProperties(list, "price-asc")), [3, 1, 2]);
  });

  test("treats a price of 0 as a real price", () => {
    const list = [listing(1, 80), listing(2, 0)];

    assert.deepEqual(ids(sortProperties(list, "price-asc")), [2, 1]);
  });

  test("handles empty and invalid input", () => {
    assert.deepEqual(sortProperties([], "price-asc"), []);
    assert.deepEqual(sortProperties(null, "price-asc"), []);
    assert.deepEqual(sortProperties(undefined, "price-desc"), []);
    assert.deepEqual(sortProperties("nope", "price-asc"), []);
  });

  test("ignores entries that are not objects without crashing", () => {
    const list = [null, listing(1, 50)];

    assert.deepEqual(sortProperties(list, "price-asc"), [listing(1, 50), null]);
  });
});

describe("SORT_OPTIONS", () => {
  test("lists the default option first", () => {
    assert.equal(SORT_OPTIONS[0].value, "default");
  });

  test("has a unique value and a label for every option", () => {
    const values = SORT_OPTIONS.map((option) => option.value);

    assert.equal(new Set(values).size, values.length);
    assert.ok(SORT_OPTIONS.every((option) => option.label.length > 0));
  });
});
