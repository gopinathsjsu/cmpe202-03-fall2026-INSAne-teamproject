const test = require("node:test");
const assert = require("node:assert/strict");

const { stubModule, freshRequire } = require("./helpers");

const {
  checkStay,
  findOpenStays,
  buildAvailability,
  formatDate,
} = require("../services/availabilityService");

const TODAY = "2026-12-01";
const booked = [
  { checkIn: "2026-12-10", checkOut: "2026-12-14" },
  { checkIn: "2026-12-20", checkOut: "2026-12-22" },
];

// ==========================================
// checkStay
// ==========================================
test("checkStay: free dates are available", () => {
  const r = checkStay({ checkIn: "2026-12-05", checkOut: "2026-12-08", today: TODAY, bookings: booked });
  assert.equal(r.available, true);
  assert.equal(r.code, "available");
  assert.equal(r.nights, 3);
});

test("checkStay: overlapping a booking is unavailable and names the booking", () => {
  const r = checkStay({ checkIn: "2026-12-12", checkOut: "2026-12-15", today: TODAY, bookings: booked });
  assert.equal(r.available, false);
  assert.equal(r.code, "booked");
  assert.match(r.message, /Dec 10, 2026 – Dec 14, 2026/);
});

test("checkStay: checking in on another guest's check-out day is allowed", () => {
  assert.equal(checkStay({ checkIn: "2026-12-14", checkOut: "2026-12-16", today: TODAY, bookings: booked }).available, true);
  assert.equal(checkStay({ checkIn: "2026-12-08", checkOut: "2026-12-10", today: TODAY, bookings: booked }).available, true);
});

test("checkStay: rejects bad ranges, past dates, long stays, window and guest limits", () => {
  const base = { today: TODAY, bookings: [] };
  assert.equal(checkStay({ ...base }).code, "missing_dates");
  assert.equal(checkStay({ ...base, checkIn: "2026-12-05", checkOut: "2026-12-05" }).code, "invalid_range");
  assert.equal(checkStay({ ...base, checkIn: "2026-11-28", checkOut: "2026-12-02" }).code, "past");
  assert.equal(checkStay({ ...base, checkIn: "2026-12-02", checkOut: "2026-12-17" }).code, "too_long");
  assert.equal(checkStay({ ...base, checkIn: "2026-12-02", checkOut: "2026-12-04", availableFrom: "2026-12-03" }).code, "outside_window");
  assert.equal(checkStay({ ...base, checkIn: "2026-12-02", checkOut: "2026-12-04", availableTo: "2026-12-03" }).code, "outside_window");
  assert.equal(checkStay({ ...base, checkIn: "2026-12-02", checkOut: "2026-12-04", guests: 5, maxGuests: 4 }).code, "too_many_guests");
  assert.equal(checkStay({ ...base, checkIn: "2026-12-02", checkOut: "2026-12-04", guests: 4, maxGuests: 4 }).available, true);
});

// ==========================================
// findOpenStays
// ==========================================
const isFree = (stay, bookings) =>
  !bookings.some((b) => stay.checkIn < b.checkOut && stay.checkOut > b.checkIn);

test("findOpenStays: earliest free, non-overlapping stays when no date is given", () => {
  const stays = findOpenStays({ nights: 2, today: TODAY, bookings: booked });
  assert.deepEqual(stays.map((s) => s.checkIn), ["2026-12-01", "2026-12-03", "2026-12-05"]);
  stays.forEach((s) => assert.equal(s.nights, 2));
});

test("findOpenStays: near a booked date, suggests the closest free stays of the same length", () => {
  const stays = findOpenStays({ nights: 3, today: TODAY, bookings: booked, near: "2026-12-11" });
  assert.equal(stays.length, 3);
  for (const s of stays) {
    assert.ok(isFree(s, booked), `${s.checkIn} is free`);
    assert.equal(s.nights, 3);
  }
  // 12-07..12-10 ends at the booking; 12-14..12-17 starts right after it.
  assert.ok(stays.some((s) => s.checkIn === "2026-12-07"));
  assert.ok(stays.some((s) => s.checkIn === "2026-12-14"));
});

test("findOpenStays: a requested date far in the future gets suggestions around that date", () => {
  const far = [{ checkIn: "2027-06-28", checkOut: "2027-07-03" }];
  const stays = findOpenStays({ nights: 2, today: TODAY, bookings: far, near: "2027-06-29" });
  assert.deepEqual(stays.map((s) => s.checkIn), ["2027-06-24", "2027-06-26", "2027-07-03"]);
});

test("findOpenStays: respects the host window and returns nothing when it is full", () => {
  const stays = findOpenStays({ nights: 2, today: TODAY, availableFrom: "2026-12-05", availableTo: "2026-12-09", bookings: [] });
  assert.ok(stays.length > 0);
  for (const s of stays) {
    assert.ok(s.checkIn >= "2026-12-05" && s.checkOut <= "2026-12-09");
  }
  assert.deepEqual(
    findOpenStays({ nights: 2, today: TODAY, availableTo: "2026-12-05", bookings: [{ checkIn: "2026-12-01", checkOut: "2026-12-05" }] }),
    []
  );
});

test("findOpenStays: caps stays at 14 nights", () => {
  const [stay] = findOpenStays({ nights: 30, today: TODAY, bookings: [] });
  assert.equal(stay.nights, 14);
});

// ==========================================
// buildAvailability
// ==========================================
test("buildAvailability: no dates -> next open stays and upcoming booked ranges", () => {
  const r = buildAvailability({
    today: TODAY,
    bookings: [{ checkIn: "2026-11-20", checkOut: "2026-11-25" }, ...booked],
  });
  assert.equal(r.check, null);
  assert.equal(r.suggestions.length, 3);
  assert.deepEqual(r.bookedRanges, booked, "past bookings are left out");
  assert.equal(r.earliestCheckIn, TODAY);
});

test("buildAvailability: booked dates -> unavailable with recommendations", () => {
  const r = buildAvailability({ checkIn: "2026-12-11", checkOut: "2026-12-13", today: TODAY, bookings: booked });
  assert.equal(r.check.available, false);
  assert.equal(r.check.code, "booked");
  assert.ok(r.suggestions.length > 0);
  r.suggestions.forEach((s) => assert.ok(isFree(s, booked)));
});

test("buildAvailability: available dates -> no recommendations", () => {
  const r = buildAvailability({ checkIn: "2026-12-02", checkOut: "2026-12-04", today: TODAY, bookings: booked });
  assert.equal(r.check.available, true);
  assert.deepEqual(r.suggestions, []);
});

test("buildAvailability: too many guests is not a date problem, so no date suggestions", () => {
  const r = buildAvailability({ checkIn: "2026-12-02", checkOut: "2026-12-04", guests: 9, maxGuests: 2, today: TODAY });
  assert.equal(r.check.code, "too_many_guests");
  assert.deepEqual(r.suggestions, []);
});

test("formatDate", () => {
  assert.equal(formatDate("2026-12-10"), "Dec 10, 2026");
});

// ==========================================
// GET /api/properties/:id/availability
// ==========================================
function loadController(respond) {
  const queries = [];
  stubModule("config/db", {
    pool: {
      query: async (sql, values) => {
        queries.push({ sql, values });
        return { rows: respond(sql, values) };
      },
    },
  });
  stubModule("services/propertyLocationService", { queuePropertyLocationUpdate: () => {} });
  stubModule("services/propertyNearbyPlacesService", { getNearbyPlaces: async () => ({}) });
  return { controller: freshRequire("controllers/propertyController"), queries };
}

function fakeResponse() {
  return {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

function inDays(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

test("endpoint: returns check, booked ranges and suggestions without guest details", async () => {
  const { controller, queries } = loadController((sql) =>
    sql.includes("FROM properties")
      ? [{ max_guests: 4, available_from: null, available_to: null }]
      : [{ check_in: inDays(5), check_out: inDays(8) }]
  );
  const res = fakeResponse();
  await controller.getPropertyAvailability(
    { params: { id: "7" }, query: { checkIn: inDays(6), checkOut: inDays(7), guests: "2" } },
    res
  );
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.check.code, "booked");
  assert.deepEqual(res.body.bookedRanges, [{ checkIn: inDays(5), checkOut: inDays(8) }]);
  assert.ok(res.body.suggestions.length > 0);
  assert.match(queries[1].sql, /status = 'confirmed'/);
  assert.doesNotMatch(queries[1].sql, /user_id|email|name/);
});

test("endpoint: validates input and hides unapproved properties", async () => {
  const { controller } = loadController(() => []);
  const call = async (params, query) => {
    const res = fakeResponse();
    await controller.getPropertyAvailability({ params, query }, res);
    return res.statusCode;
  };
  assert.equal(await call({ id: "abc" }, {}), 400);
  assert.equal(await call({ id: "1" }, { checkIn: "12/10/2026" }), 400);
  assert.equal(await call({ id: "1" }, { guests: "0" }), 400);
  assert.equal(await call({ id: "1" }, {}), 404);
});
