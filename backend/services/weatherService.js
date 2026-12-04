// ==========================================
// WEATHER SERVICE
// Daily weather for the days of a stay, from
// Open-Meteo (free, no key; credit required).
//
// - Stays within the forecast window get the
//   real forecast.
// - Stays further out get "typical" weather:
//   what the same dates were like last year.
// ==========================================

const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive";

// Open-Meteo forecasts 16 days, today included.
const FORECAST_DAYS = 16;

// Days shown when no dates are picked.
const DEFAULT_DAYS = 7;

// A 14 night stay covers 15 days.
const MAX_DAYS = 15;

// Bookings open about a year ahead.
const MAX_DAYS_AHEAD = 366;

const REQUEST_TIMEOUT_MS = 5000;

const CACHE_TTL_MS = 60 * 60 * 1000;
const CACHE_MAX_ENTRIES = 500;

const DAY_MS = 24 * 60 * 60 * 1000;

// ==========================================
// DATE HELPERS (UTC, "YYYY-MM-DD")
// ==========================================
const todayUtc = () => new Date().toISOString().slice(0, 10);

function isIsoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function addDays(date, days) {
  const time = Date.parse(`${date}T00:00:00Z`) + days * DAY_MS;
  return new Date(time).toISOString().slice(0, 10);
}

function daysBetween(start, end) {
  return Math.round(
    (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) /
      DAY_MS
  );
}

// The same calendar date one year earlier.
// Feb 29 becomes Feb 28.
function oneYearEarlier(date) {
  const [year, month, day] = date.split("-");
  const earlier = `${Number(year) - 1}-${month}-${day}`;

  return isIsoDate(earlier) ? earlier : `${Number(year) - 1}-${month}-28`;
}

// ==========================================
// RESOLVE STAY DATES
// Turns the optional start/end query values into
// a date range, or an error message for a 400.
// No dates means the next DEFAULT_DAYS days.
// ==========================================
function resolveStayDates({ start, end } = {}, today = todayUtc()) {
  if (!start && !end) {
    return {
      start: today,
      end: addDays(today, DEFAULT_DAYS - 1),
    };
  }

  if (!start || !end) {
    return { error: "Provide both start and end dates" };
  }

  if (!isIsoDate(start) || !isIsoDate(end)) {
    return { error: "Dates must use YYYY-MM-DD format" };
  }

  if (end < start) {
    return { error: "End date must be on or after start date" };
  }

  if (daysBetween(start, end) + 1 > MAX_DAYS) {
    return { error: `Weather covers at most ${MAX_DAYS} days` };
  }

  // One day of slack: a US evening is already
  // tomorrow in UTC.
  if (start < addDays(today, -1)) {
    return { error: "Start date cannot be in the past" };
  }

  if (daysBetween(today, start) > MAX_DAYS_AHEAD) {
    return { error: "Start date is too far in the future" };
  }

  return { start, end };
}

// ==========================================
// WEATHER CODES
// Maps Open-Meteo (WMO) codes to a condition
// key the frontend picks an icon for.
// ==========================================
function describeWeatherCode(code) {
  if (code === 0) return { condition: "clear", label: "Clear" };
  if (code === 1 || code === 2) {
    return { condition: "partly-cloudy", label: "Partly cloudy" };
  }
  if (code === 3) return { condition: "cloudy", label: "Cloudy" };
  if (code === 45 || code === 48) return { condition: "fog", label: "Fog" };
  if (code >= 51 && code <= 57) {
    return { condition: "drizzle", label: "Drizzle" };
  }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return { condition: "rain", label: "Rain" };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { condition: "snow", label: "Snow" };
  }
  if (code >= 95 && code <= 99) {
    return { condition: "thunderstorm", label: "Thunderstorms" };
  }

  return { condition: "unknown", label: "Unknown" };
}

const roundOrNull = (value, digits = 0) => {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;

  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

// ==========================================
// OPEN-METEO REQUEST
// ==========================================
async function fetchDaily(url, params) {
  const response = await fetch(`${url}?${new URLSearchParams(params)}`, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Open-Meteo HTTP ${response.status}`);
  }

  const data = await response.json();

  if (!data?.daily || !Array.isArray(data.daily.time)) {
    throw new Error("Open-Meteo returned no daily data");
  }

  return data.daily;
}

const cache = new Map();

function readCache(key) {
  const entry = cache.get(key);

  if (!entry) return null;

  if (entry.expires <= Date.now()) {
    cache.delete(key);
    return null;
  }

  return entry.value;
}

function writeCache(key, value) {
  if (cache.size >= CACHE_MAX_ENTRIES) {
    // Maps keep insertion order: drop the oldest.
    cache.delete(cache.keys().next().value);
  }

  cache.set(key, { value, expires: Date.now() + CACHE_TTL_MS });
}

function clearWeatherCache() {
  cache.clear();
}

// Turns Open-Meteo daily data into the stay's
// days. Each day carries the stay's own date,
// even when the data is from last year.
function toStayDays(daily, kind, start, end) {
  const stayLength = daysBetween(start, end) + 1;

  return daily.time.slice(0, stayLength).map((_, index) => ({
    date: addDays(start, index),
    ...describeWeatherCode(daily.weather_code?.[index]),
    high: roundOrNull(daily.temperature_2m_max?.[index]),
    low: roundOrNull(daily.temperature_2m_min?.[index]),
    rainChance:
      kind === "forecast"
        ? roundOrNull(daily.precipitation_probability_max?.[index])
        : null,
    rainInches:
      kind === "typical"
        ? roundOrNull(daily.precipitation_sum?.[index], 2)
        : null,
  }));
}

async function lookUp(kind, { lat, lng, start, end }) {
  const cacheKey = `${kind}:${lat}:${lng}:${start}:${end}`;
  const cached = readCache(cacheKey);

  if (cached) return cached;

  const common = {
    latitude: lat,
    longitude: lng,
    temperature_unit: "fahrenheit",
    precipitation_unit: "inch",
    timezone: "auto",
  };

  const daily =
    kind === "forecast"
      ? await fetchDaily(FORECAST_URL, {
          ...common,
          daily:
            "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
          start_date: start,
          end_date: end,
        })
      : await fetchDaily(ARCHIVE_URL, {
          ...common,
          daily:
            "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum",
          start_date: oneYearEarlier(start),
          end_date: oneYearEarlier(end),
        });

  const result = {
    status: "ok",
    kind,
    days: toStayDays(daily, kind, start, end),
  };

  writeCache(cacheKey, result);

  return result;
}

// ==========================================
// GET STAY WEATHER
// Never throws. Resolves to
// { status: "ok", kind, days } or
// { status: "unavailable", kind, days: [] }.
// kind is "forecast" or "typical". If the
// forecast fails, last year's weather is used.
// ==========================================
async function getStayWeather({
  latitude,
  longitude,
  start,
  end,
  today = todayUtc(),
}) {
  const kind =
    daysBetween(today, end) < FORECAST_DAYS ? "forecast" : "typical";

  const request = {
    lat: Number(latitude).toFixed(4),
    lng: Number(longitude).toFixed(4),
    start,
    end,
  };

  if (kind === "forecast") {
    try {
      return await lookUp("forecast", request);
    } catch (error) {
      console.error(
        "Weather forecast failed, using last year's weather:",
        error.message
      );
    }
  }

  try {
    return await lookUp("typical", request);
  } catch (error) {
    console.error("Weather lookup failed:", error.message);

    return { status: "unavailable", kind, days: [] };
  }
}

module.exports = {
  clearWeatherCache,
  describeWeatherCode,
  getStayWeather,
  oneYearEarlier,
  resolveStayDates,
};
