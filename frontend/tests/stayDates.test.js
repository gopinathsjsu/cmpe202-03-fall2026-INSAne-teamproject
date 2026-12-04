import test from "node:test";
import assert from "node:assert/strict";

import {
  formatShortDate,
  formatLongDate,
  formatStayRange,
  nightsLabel,
} from "../src/utils/stayDates.js";

test("formats single dates", () => {
  assert.equal(formatShortDate("2026-12-10"), "Dec 10");
  assert.equal(formatLongDate("2026-12-10"), "Dec 10, 2026");
  assert.equal(formatShortDate(""), "");
});

test("formats stay ranges, adding years across new year", () => {
  assert.equal(formatStayRange("2026-12-10", "2026-12-12"), "Dec 10 – Dec 12");
  assert.equal(formatStayRange("2026-12-30", "2027-01-02"), "Dec 30, 2026 – Jan 2, 2027");
  assert.equal(formatStayRange("2026-12-10", ""), "");
});

test("nights label", () => {
  assert.equal(nightsLabel(1), "1 night");
  assert.equal(nightsLabel(3), "3 nights");
});
