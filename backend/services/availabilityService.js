// ==========================================
// BOOKING AVAILABILITY
// Pure date logic (no database) used by
// GET /api/properties/:id/availability:
//  - checkStay: can these dates be booked?
//  - findOpenStays: recommended dates that can.
// Dates are YYYY-MM-DD strings. A stay occupies
// the nights from checkIn up to (not including)
// checkOut, so a guest may check in on the day
// another guest checks out.
// ==========================================

const MAX_NIGHTS = 14;
const DEFAULT_NIGHTS = 2;
const SEARCH_DAYS = 180;
const MAX_SUGGESTIONS = 3;
const DAY_MS = 86400000;

const toTime = (iso) => Date.parse(`${iso}T00:00:00Z`);

function addDays(iso, days) {
  return new Date(toTime(iso) + days * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

function nightsBetween(checkIn, checkOut) {
  return Math.round((toTime(checkOut) - toTime(checkIn)) / DAY_MS);
}

function overlaps(startA, endA, startB, endB) {
  return startA < endB && endA > startB;
}

// "2026-12-10" -> "Dec 10, 2026"
function formatDate(iso) {
  return new Date(toTime(iso)).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

const later = (a, b) => (a && b ? (a > b ? a : b) : a || b);

// The first day a stay may start.
function earliestCheckIn({ today, availableFrom }) {
  return later(today, availableFrom);
}

// ==========================================
// CHECK ONE STAY
// Returns { available, code, message, nights }.
// ==========================================
function checkStay({
  checkIn,
  checkOut,
  guests,
  today,
  availableFrom = null,
  availableTo = null,
  maxGuests = null,
  bookings = [],
}) {
  const result = (available, code, message, nights = null) => ({
    available,
    code,
    message,
    nights,
  });

  if (!checkIn || !checkOut) {
    return result(false, "missing_dates", "Select check-in and check-out dates.");
  }

  const nights = nightsBetween(checkIn, checkOut);

  if (nights < 1) {
    return result(false, "invalid_range", "Check-out must be after check-in.");
  }

  if (nights > MAX_NIGHTS) {
    return result(
      false,
      "too_long",
      `Stays can be at most ${MAX_NIGHTS} nights. You picked ${nights}.`,
      nights
    );
  }

  if (checkIn < today) {
    return result(false, "past", "Check-in cannot be in the past.", nights);
  }

  if (availableFrom && checkIn < availableFrom) {
    return result(
      false,
      "outside_window",
      `The host accepts guests from ${formatDate(availableFrom)}.`,
      nights
    );
  }

  if (availableTo && checkOut > availableTo) {
    return result(
      false,
      "outside_window",
      `The last check-out the host allows is ${formatDate(availableTo)}.`,
      nights
    );
  }

  if (
    guests !== undefined &&
    guests !== null &&
    maxGuests &&
    Number(guests) > Number(maxGuests)
  ) {
    return result(
      false,
      "too_many_guests",
      `This place fits up to ${maxGuests} ${Number(maxGuests) === 1 ? "guest" : "guests"}.`,
      nights
    );
  }

  const clash = bookings.find((booking) =>
    overlaps(checkIn, checkOut, booking.checkIn, booking.checkOut)
  );

  if (clash) {
    return result(
      false,
      "booked",
      `Already booked ${formatDate(clash.checkIn)} – ${formatDate(clash.checkOut)}.`,
      nights
    );
  }

  return result(true, "available", "Available for your dates.", nights);
}

// ==========================================
// RECOMMEND OPEN STAYS
// Finds up to `limit` stays of `nights` nights
// that are free. With `near` (a requested
// check-in), the closest ones come first;
// otherwise the earliest. Suggestions never
// overlap each other, so they are real choices.
// ==========================================
function findOpenStays({
  nights = DEFAULT_NIGHTS,
  today,
  availableFrom = null,
  availableTo = null,
  bookings = [],
  near = null,
  limit = MAX_SUGGESTIONS,
}) {
  const length = Math.min(
    MAX_NIGHTS,
    Math.max(1, Math.round(Number(nights)) || DEFAULT_NIGHTS)
  );

  // Search the next 6 months, or, for a requested
  // date, 3 months either side of it.
  const earliest = earliestCheckIn({ today, availableFrom });
  const half = SEARCH_DAYS / 2;
  const first = near ? later(earliest, addDays(near, -half)) : earliest;
  const searchEnd = near
    ? addDays(later(near, earliest), half + length)
    : addDays(first, SEARCH_DAYS);
  const lastCheckOut =
    availableTo && availableTo < searchEnd ? availableTo : searchEnd;

  const candidates = [];

  for (
    let checkIn = first;
    addDays(checkIn, length) <= lastCheckOut;
    checkIn = addDays(checkIn, 1)
  ) {
    const checkOut = addDays(checkIn, length);

    const free = !bookings.some((booking) =>
      overlaps(checkIn, checkOut, booking.checkIn, booking.checkOut)
    );

    if (free) candidates.push({ checkIn, checkOut, nights: length });
  }

  if (near) {
    const target = toTime(near);
    candidates.sort(
      (a, b) =>
        Math.abs(toTime(a.checkIn) - target) -
          Math.abs(toTime(b.checkIn) - target) ||
        a.checkIn.localeCompare(b.checkIn)
    );
  }

  const picked = [];

  for (const stay of candidates) {
    if (picked.length >= limit) break;

    const clashesWithPicked = picked.some((other) =>
      overlaps(stay.checkIn, stay.checkOut, other.checkIn, other.checkOut)
    );

    if (!clashesWithPicked) picked.push(stay);
  }

  return picked.sort((a, b) => a.checkIn.localeCompare(b.checkIn));
}

// ==========================================
// FULL ANSWER FOR THE BOOKING CARD
// Checks the requested stay (if any) and, when
// it can't be booked because of its dates,
// recommends dates that can.
// ==========================================
const DATE_PROBLEMS = new Set([
  "past",
  "outside_window",
  "booked",
  "too_long",
]);

function buildAvailability({
  checkIn = null,
  checkOut = null,
  guests = null,
  today,
  availableFrom = null,
  availableTo = null,
  maxGuests = null,
  bookings = [],
}) {
  const schedule = { today, availableFrom, availableTo, bookings };

  const upcoming = bookings
    .filter((booking) => booking.checkOut > today)
    .sort((a, b) => a.checkIn.localeCompare(b.checkIn));

  const base = {
    today,
    availableFrom,
    availableTo,
    maxGuests,
    earliestCheckIn: earliestCheckIn(schedule),
    bookedRanges: upcoming.map(({ checkIn: start, checkOut: end }) => ({
      checkIn: start,
      checkOut: end,
    })),
  };

  // No complete stay picked yet: show the next
  // open stays (near the check-in, if one is set).
  if (!checkIn || !checkOut) {
    return {
      ...base,
      check: null,
      suggestions: findOpenStays({ ...schedule, near: checkIn }),
    };
  }

  const check = checkStay({
    checkIn,
    checkOut,
    guests,
    maxGuests,
    ...schedule,
  });

  let suggestions = [];

  if (DATE_PROBLEMS.has(check.code)) {
    suggestions = findOpenStays({
      ...schedule,
      nights: check.nights || DEFAULT_NIGHTS,
      near: checkIn < today ? today : checkIn,
    });
  } else if (check.code === "invalid_range") {
    suggestions = findOpenStays({ ...schedule, near: checkIn });
  }

  return { ...base, check, suggestions };
}

module.exports = {
  MAX_NIGHTS,
  DEFAULT_NIGHTS,
  SEARCH_DAYS,
  addDays,
  formatDate,
  nightsBetween,
  overlaps,
  checkStay,
  findOpenStays,
  buildAvailability,
};
