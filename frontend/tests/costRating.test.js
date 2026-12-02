import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  MID_RANGE_FROM,
  PREMIUM_FROM,
  getCostRating,
} from "../src/utils/costRating.js";

const symbolsFor = (price) => getCostRating(price)?.symbols;

describe("getCostRating", () => {
  test("rates low prices as $ Budget", () => {
    assert.deepEqual(getCostRating(45), {
      symbols: "$",
      label: "Budget",
    });
  });

  test("rates middle prices as $$ Mid-range", () => {
    assert.deepEqual(getCostRating(150), {
      symbols: "$$",
      label: "Mid-range",
    });
  });

  test("rates high prices as $$$ Premium", () => {
    assert.deepEqual(getCostRating(450), {
      symbols: "$$$",
      label: "Premium",
    });
  });

  test("uses the documented boundaries", () => {
    assert.equal(MID_RANGE_FROM, 100);
    assert.equal(PREMIUM_FROM, 200);

    assert.equal(symbolsFor(99.99), "$");
    assert.equal(symbolsFor(100), "$$");
    assert.equal(symbolsFor(199.99), "$$");
    assert.equal(symbolsFor(200), "$$$");
  });

  test("treats a price of 0 as Budget", () => {
    assert.equal(symbolsFor(0), "$");
  });

  test("reads prices that arrive as strings", () => {
    assert.equal(symbolsFor("140.00"), "$$");
    assert.equal(symbolsFor("260"), "$$$");
  });

  test("returns null when there is no usable price", () => {
    for (const bad of [null, undefined, "", "abc", NaN, Infinity, -5, {}]) {
      assert.equal(getCostRating(bad), null, `input: ${String(bad)}`);
    }
  });

  test("never returns a rating for a missing price", () => {
    // Number(null) and Number("") are 0, which must not become $.
    assert.equal(getCostRating(null), null);
    assert.equal(getCostRating(""), null);
  });

  test("matches the demo listing prices", () => {
    assert.equal(symbolsFor(120), "$$");
    assert.equal(symbolsFor(140), "$$");
    assert.equal(symbolsFor(180), "$$");
    assert.equal(symbolsFor(260), "$$$");
  });
});
