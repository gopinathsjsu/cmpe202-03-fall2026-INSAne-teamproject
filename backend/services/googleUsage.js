// ==========================================
// GOOGLE USAGE LIMIT
// Counts server-side Google API calls per day.
// Once the daily limit is reached, callers use
// the free OpenStreetMap fallback instead.
// The count is kept in memory and resets each
// day and on restart.
// ==========================================

const DEFAULT_DAILY_LIMIT = 100;

let day = null;
let used = 0;
let warnedToday = false;

const today = () => new Date().toISOString().slice(0, 10);

function dailyLimit() {
  const raw = process.env.GOOGLE_DAILY_LIMIT;

  // A blank value means "not set", not zero.
  if (raw === undefined || raw.trim() === "") {
    return DEFAULT_DAILY_LIMIT;
  }

  const value = Number(raw);

  return Number.isInteger(value) && value >= 0
    ? value
    : DEFAULT_DAILY_LIMIT;
}

// Reserves `calls` Google requests.
// Returns false when that would pass the daily limit.
function tryUseGoogle(calls = 1) {
  if (day !== today()) {
    day = today();
    used = 0;
    warnedToday = false;
  }

  if (used + calls > dailyLimit()) {
    if (!warnedToday) {
      console.warn(
        `Google daily limit (${dailyLimit()}) reached; using OpenStreetMap.`
      );
      warnedToday = true;
    }

    return false;
  }

  used += calls;
  return true;
}

function resetGoogleUsage() {
  day = null;
  used = 0;
  warnedToday = false;
}

module.exports = { tryUseGoogle, resetGoogleUsage };
