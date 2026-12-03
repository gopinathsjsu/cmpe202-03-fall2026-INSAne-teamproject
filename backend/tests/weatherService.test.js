const { test, describe, beforeEach, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");

const { jsonResponse, mockFetch } = require("./helpers");
const {
  clearWeatherCache,
  describeWeatherCode,
  getStayWeather,
  oneYearEarlier,
  resolveStayDates,
} = require("../services/weatherService");

const TODAY = "2026-12-02";
const PLACE = { latitude: 37.3382, longitude: -121.8863 };

// Open-Meteo daily data for consecutive days.
const daily = (start, rows, extra) => ({
  daily: {
    time: rows.map((_, index) => {
      const date = new Date(`${start}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() + index);
      return date.toISOString().slice(0, 10);
    }),
    weather_code: rows.map((row) => row[0]),
    temperature_2m_max: rows.map((row) => row[1]),
    temperature_2m_min: rows.map((row) => row[2]),
    [extra]: rows.map((row) => row[3]),
  },
});

let fetchMock;

beforeEach(() => {
  clearWeatherCache();
  mock.method(console, "error", () => {});
});

afterEach(() => {
  fetchMock?.restore();
  fetchMock = null;
  mock.restoreAll();
});

describe("resolveStayDates", () => {
  test("defaults to the next 7 days", () => {
    assert.deepEqual(resolveStayDates({}, TODAY), {
      start: "2026-12-02",
      end: "2026-12-08",
    });
  });

  test("accepts a valid stay", () => {
    assert.deepEqual(
      resolveStayDates({ start: "2026-12-10", end: "2026-12-14" }, TODAY),
      { start: "2026-12-10", end: "2026-12-14" }
    );
  });

  test("allows yesterday because of time zones", () => {
    assert.equal(
      resolveStayDates({ start: "2026-12-01", end: "2026-12-03" }, TODAY)
        .error,
      undefined
    );
  });

  test("rejects bad input", () => {
    const cases = [
      [{ start: "2026-12-10" }, "Provide both start and end dates"],
      [{ start: "12/10/2026", end: "2026-12-12" }, "Dates must use YYYY-MM-DD format"],
      [{ start: "2026-02-30", end: "2026-03-02" }, "Dates must use YYYY-MM-DD format"],
      [{ start: "2026-12-12", end: "2026-12-10" }, "End date must be on or after start date"],
      [{ start: "2026-12-10", end: "2026-12-25" }, "Weather covers at most 15 days"],
      [{ start: "2026-11-25", end: "2026-11-27" }, "Start date cannot be in the past"],
      [{ start: "2028-01-10", end: "2028-01-12" }, "Start date is too far in the future"],
    ];

    for (const [query, message] of cases) {
      assert.equal(resolveStayDates(query, TODAY).error, message);
    }
  });

  test("allows a full 14 night stay", () => {
    assert.equal(
      resolveStayDates({ start: "2026-12-10", end: "2026-12-24" }, TODAY)
        .error,
      undefined
    );
  });
});

describe("describeWeatherCode", () => {
  test("maps codes to conditions", () => {
    assert.equal(describeWeatherCode(0).condition, "clear");
    assert.equal(describeWeatherCode(2).condition, "partly-cloudy");
    assert.equal(describeWeatherCode(3).condition, "cloudy");
    assert.equal(describeWeatherCode(45).condition, "fog");
    assert.equal(describeWeatherCode(53).condition, "drizzle");
    assert.equal(describeWeatherCode(63).condition, "rain");
    assert.equal(describeWeatherCode(81).condition, "rain");
    assert.equal(describeWeatherCode(73).condition, "snow");
    assert.equal(describeWeatherCode(86).condition, "snow");
    assert.equal(describeWeatherCode(95).condition, "thunderstorm");
    assert.equal(describeWeatherCode(undefined).condition, "unknown");
  });
});

describe("oneYearEarlier", () => {
  test("moves a date back one year", () => {
    assert.equal(oneYearEarlier("2027-03-15"), "2026-03-15");
  });

  test("turns Feb 29 into Feb 28", () => {
    assert.equal(oneYearEarlier("2028-02-29"), "2027-02-28");
  });
});

describe("getStayWeather", () => {
  test("uses the forecast for stays in the next 16 days", async () => {
    fetchMock = mockFetch(() =>
      jsonResponse(
        daily(
          "2026-12-10",
          [
            [0, 61.4, 44.6, 10],
            [63, 55, 47.2, 80],
          ],
          "precipitation_probability_max"
        )
      )
    );

    const result = await getStayWeather({
      ...PLACE,
      start: "2026-12-10",
      end: "2026-12-11",
      today: TODAY,
    });

    const url = new URL(fetchMock.calls[0].url);
    assert.equal(url.origin + url.pathname, "https://api.open-meteo.com/v1/forecast");
    assert.equal(url.searchParams.get("start_date"), "2026-12-10");
    assert.equal(url.searchParams.get("end_date"), "2026-12-11");
    assert.equal(url.searchParams.get("temperature_unit"), "fahrenheit");

    assert.equal(result.status, "ok");
    assert.equal(result.kind, "forecast");
    assert.deepEqual(result.days, [
      {
        date: "2026-12-10",
        condition: "clear",
        label: "Clear",
        high: 61,
        low: 45,
        rainChance: 10,
        rainInches: null,
      },
      {
        date: "2026-12-11",
        condition: "rain",
        label: "Rain",
        high: 55,
        low: 47,
        rainChance: 80,
        rainInches: null,
      },
    ]);
  });

  test("uses last year's weather for stays further out", async () => {
    fetchMock = mockFetch(() =>
      jsonResponse(
        daily("2026-02-01", [[3, 58, 40, 0.123]], "precipitation_sum")
      )
    );

    const result = await getStayWeather({
      ...PLACE,
      start: "2027-02-01",
      end: "2027-02-01",
      today: TODAY,
    });

    const url = new URL(fetchMock.calls[0].url);
    assert.equal(url.hostname, "archive-api.open-meteo.com");
    assert.equal(url.searchParams.get("start_date"), "2026-02-01");
    assert.equal(url.searchParams.get("end_date"), "2026-02-01");

    assert.equal(result.kind, "typical");
    // Days carry the stay's dates, not last year's.
    assert.equal(result.days[0].date, "2027-02-01");
    assert.equal(result.days[0].rainChance, null);
    assert.equal(result.days[0].rainInches, 0.12);
  });

  test("treats the 16th day as forecast and the 17th as typical", async () => {
    fetchMock = mockFetch(() =>
      jsonResponse(daily("2026-12-17", [[0, 60, 40, 0]], "x"))
    );

    await getStayWeather({ ...PLACE, start: "2026-12-17", end: "2026-12-17", today: TODAY });
    await getStayWeather({ ...PLACE, start: "2026-12-18", end: "2026-12-18", today: TODAY });

    assert.equal(new URL(fetchMock.calls[0].url).hostname, "api.open-meteo.com");
    assert.equal(new URL(fetchMock.calls[1].url).hostname, "archive-api.open-meteo.com");
  });

  test("falls back to last year's weather when the forecast fails", async () => {
    fetchMock = mockFetch((url) => {
      if (url.includes("api.open-meteo.com/v1/forecast")) {
        throw new Error("timeout");
      }
      return jsonResponse(daily("2025-12-10", [[2, 59, 41, 0]], "precipitation_sum"));
    });

    const result = await getStayWeather({
      ...PLACE,
      start: "2026-12-10",
      end: "2026-12-10",
      today: TODAY,
    });

    assert.equal(fetchMock.calls.length, 2);
    assert.equal(
      new URL(fetchMock.calls[1].url).searchParams.get("start_date"),
      "2025-12-10"
    );
    assert.equal(result.status, "ok");
    assert.equal(result.kind, "typical");
    assert.equal(result.days[0].date, "2026-12-10");
    assert.equal(result.days[0].condition, "partly-cloudy");
  });

  test("returns unavailable when both Open-Meteo services fail", async () => {
    fetchMock = mockFetch(() => {
      throw new Error("timeout");
    });

    const result = await getStayWeather({
      ...PLACE,
      start: "2026-12-10",
      end: "2026-12-11",
      today: TODAY,
    });

    assert.deepEqual(result, { status: "unavailable", kind: "forecast", days: [] });
  });

  test("returns unavailable on an HTTP error or missing data", async () => {
    fetchMock = mockFetch((url, options, call) =>
      call === 1 ? jsonResponse({}, 429) : jsonResponse({ reason: "no data" })
    );

    const args = { ...PLACE, start: "2027-02-10", end: "2027-02-10", today: TODAY };

    assert.equal((await getStayWeather(args)).status, "unavailable");
    assert.equal((await getStayWeather(args)).status, "unavailable");
  });

  test("caches successful lookups but not failures", async () => {
    fetchMock = mockFetch((url, options, call) => {
      if (call <= 2) throw new Error("down");
      return jsonResponse(daily("2026-12-10", [[0, 60, 40, 5]], "precipitation_probability_max"));
    });

    const args = { ...PLACE, start: "2026-12-10", end: "2026-12-10", today: TODAY };

    // Forecast and fallback both fail: nothing cached.
    assert.equal((await getStayWeather(args)).status, "unavailable");
    assert.equal((await getStayWeather(args)).status, "ok");
    assert.equal((await getStayWeather(args)).status, "ok");
    assert.equal(fetchMock.calls.length, 3);
  });
});
