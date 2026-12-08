import test from "node:test";
import assert from "node:assert/strict";

import { canHostCancel } from "../src/utils/hostBookings.js";

const TODAY = "2026-12-10";

test("a confirmed reservation that has not started can be cancelled", () => {
  assert.equal(
    canHostCancel({ status: "confirmed", check_in: "2026-12-20" }, TODAY),
    true
  );
});

test("a reservation starting today can still be cancelled", () => {
  assert.equal(
    canHostCancel({ status: "confirmed", check_in: TODAY }, TODAY),
    true
  );
});

test("a stay that already started cannot be cancelled", () => {
  assert.equal(
    canHostCancel({ status: "confirmed", check_in: "2026-12-09" }, TODAY),
    false
  );
});

test("a finished stay cannot be cancelled", () => {
  assert.equal(
    canHostCancel({ status: "confirmed", check_in: "2026-11-01" }, TODAY),
    false
  );
});

test("an already cancelled reservation cannot be cancelled again", () => {
  assert.equal(
    canHostCancel({ status: "cancelled", check_in: "2026-12-20" }, TODAY),
    false
  );
});

test("accepts check-in in either field name, with or without a time", () => {
  assert.equal(
    canHostCancel({ status: "confirmed", checkIn: "2026-12-20" }, TODAY),
    true
  );
  assert.equal(
    canHostCancel({ status: "confirmed", check_in: "2026-12-20T00:00:00.000Z" }, TODAY),
    true
  );
});

test("a missing or bad check-in date cannot be cancelled", () => {
  assert.equal(canHostCancel({ status: "confirmed" }, TODAY), false);
  assert.equal(canHostCancel({ status: "confirmed", check_in: "soon" }, TODAY), false);
  assert.equal(canHostCancel({ status: "confirmed", check_in: "" }, TODAY), false);
});

test("handles a missing booking", () => {
  assert.equal(canHostCancel(undefined, TODAY), false);
  assert.equal(canHostCancel(null, TODAY), false);
});
