const { test, describe, beforeEach, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");

const {
  jsonResponse,
  mockFetch,
  setEnv,
} = require("./helpers");
const { resetGoogleUsage } = require("../services/googleUsage");
const {
  buildAddressQuery,
  geocodeAddress,
  hasGoogleKey,
  isGeocodingEnabled,
} = require("../services/geocodingService");

const GOOGLE_HOST = "maps.googleapis.com";
const NOMINATIM_HOST = "nominatim.openstreetmap.org";

const SJSU = {
  address: "One Washington Square",
  city: "San Jose",
  state: "CA",
  zipCode: "95192",
};

const googleOk = (lat, lng) =>
  jsonResponse({
    status: "OK",
    results: [{ geometry: { location: { lat, lng } } }],
  });

const nominatimOk = (lat, lon) =>
  jsonResponse([{ lat: String(lat), lon: String(lon) }]);

let restoreEnv;
let fetchMock;

beforeEach(() => {
  resetGoogleUsage();
  restoreEnv = setEnv({
    GOOGLE_MAPS_SERVER_KEY: "test-key",
    GOOGLE_DAILY_LIMIT: undefined,
  });
  mock.method(console, "error", () => {});
  mock.method(console, "warn", () => {});
});

afterEach(() => {
  fetchMock?.restore();
  fetchMock = null;
  restoreEnv();
  mock.restoreAll();
});

describe("buildAddressQuery", () => {
  test("joins the parts with commas", () => {
    assert.equal(
      buildAddressQuery(SJSU),
      "One Washington Square, San Jose, CA, 95192"
    );
  });

  test("trims whitespace and skips blank parts", () => {
    assert.equal(
      buildAddressQuery({
        address: "  ",
        city: " Austin ",
        state: "TX",
        zipCode: "",
      }),
      "Austin, TX"
    );
  });

  test("ignores values that are not strings", () => {
    assert.equal(
      buildAddressQuery({ address: 5, city: null, state: "CA" }),
      "CA"
    );
  });

  test("returns null when there is nothing to look up", () => {
    assert.equal(buildAddressQuery({}), null);
    assert.equal(
      buildAddressQuery({ address: "", city: " " }),
      null
    );
  });
});

describe("configuration helpers", () => {
  test("geocoding is always enabled because a fallback exists", () => {
    assert.equal(isGeocodingEnabled(), true);
  });

  test("hasGoogleKey reflects the environment", () => {
    assert.equal(hasGoogleKey(), true);

    delete process.env.GOOGLE_MAPS_SERVER_KEY;
    assert.equal(hasGoogleKey(), false);
  });
});

describe("geocodeAddress with Google", () => {
  test("returns Google's coordinates", async () => {
    fetchMock = mockFetch(() => googleOk(37.33, -121.88));

    assert.deepEqual(await geocodeAddress(SJSU), {
      latitude: 37.33,
      longitude: -121.88,
    });
  });

  test("sends the address, the US filter and the key", async () => {
    fetchMock = mockFetch(() => googleOk(1, 2));

    await geocodeAddress(SJSU);

    assert.equal(fetchMock.calls.length, 1);

    const url = new URL(fetchMock.calls[0].url);
    assert.equal(url.host, GOOGLE_HOST);
    assert.equal(url.searchParams.get("key"), "test-key");
    assert.equal(url.searchParams.get("components"), "country:US");
    assert.equal(
      url.searchParams.get("address"),
      "One Washington Square, San Jose, CA, 95192"
    );
  });

  test("does not call Google or anything else without a location", async () => {
    fetchMock = mockFetch(() => googleOk(1, 2));

    assert.equal(await geocodeAddress({}), null);
    assert.equal(fetchMock.calls.length, 0);
  });

  test("falls back to OpenStreetMap when Google finds nothing", async () => {
    fetchMock = mockFetch((url) =>
      url.includes(GOOGLE_HOST)
        ? jsonResponse({ status: "ZERO_RESULTS", results: [] })
        : nominatimOk(10, 20)
    );

    assert.deepEqual(await geocodeAddress(SJSU), {
      latitude: 10,
      longitude: 20,
    });
  });

  test("falls back when Google rejects the key", async () => {
    fetchMock = mockFetch((url) =>
      url.includes(GOOGLE_HOST)
        ? jsonResponse({
            status: "REQUEST_DENIED",
            error_message: "bad key",
            results: [],
          })
        : nominatimOk(10, 20)
    );

    assert.deepEqual(await geocodeAddress(SJSU), {
      latitude: 10,
      longitude: 20,
    });
    assert.ok(console.error.mock.callCount() >= 1);
  });

  test("falls back when Google returns an HTTP error", async () => {
    fetchMock = mockFetch((url) =>
      url.includes(GOOGLE_HOST)
        ? jsonResponse({}, 500)
        : nominatimOk(10, 20)
    );

    assert.deepEqual(await geocodeAddress(SJSU), {
      latitude: 10,
      longitude: 20,
    });
  });

  test("falls back when the Google request throws", async () => {
    fetchMock = mockFetch((url) => {
      if (url.includes(GOOGLE_HOST)) {
        throw new Error("network down");
      }

      return nominatimOk(10, 20);
    });

    assert.deepEqual(await geocodeAddress(SJSU), {
      latitude: 10,
      longitude: 20,
    });
  });

  test("falls back when Google returns unusable coordinates", async () => {
    fetchMock = mockFetch((url) =>
      url.includes(GOOGLE_HOST)
        ? jsonResponse({
            status: "OK",
            results: [{ geometry: { location: { lat: "x" } } }],
          })
        : nominatimOk(10, 20)
    );

    assert.deepEqual(await geocodeAddress(SJSU), {
      latitude: 10,
      longitude: 20,
    });
  });
});

describe("geocodeAddress daily limit", () => {
  test("skips Google when the daily limit is 0", async () => {
    process.env.GOOGLE_DAILY_LIMIT = "0";
    fetchMock = mockFetch(() => nominatimOk(10, 20));

    await geocodeAddress(SJSU);

    assert.equal(
      fetchMock.calls.some((call) => call.url.includes(GOOGLE_HOST)),
      false
    );
  });

  test("switches to OpenStreetMap once the limit is used", async () => {
    process.env.GOOGLE_DAILY_LIMIT = "1";
    fetchMock = mockFetch((url) =>
      url.includes(GOOGLE_HOST) ? googleOk(1, 2) : nominatimOk(10, 20)
    );

    assert.deepEqual(await geocodeAddress(SJSU), {
      latitude: 1,
      longitude: 2,
    });
    assert.deepEqual(await geocodeAddress(SJSU), {
      latitude: 10,
      longitude: 20,
    });
  });
});

describe("geocodeAddress without a Google key", () => {
  beforeEach(() => {
    delete process.env.GOOGLE_MAPS_SERVER_KEY;
  });

  test("uses only OpenStreetMap", async () => {
    fetchMock = mockFetch(() => nominatimOk(30.26, -97.74));

    assert.deepEqual(await geocodeAddress(SJSU), {
      latitude: 30.26,
      longitude: -97.74,
    });
    assert.equal(fetchMock.calls.length, 1);
    assert.equal(new URL(fetchMock.calls[0].url).host, NOMINATIM_HOST);
  });

  test("identifies itself and limits the search to the US", async () => {
    fetchMock = mockFetch(() => nominatimOk(1, 2));

    await geocodeAddress(SJSU);

    const { url, options } = fetchMock.calls[0];
    const params = new URL(url).searchParams;

    assert.equal(options.headers["User-Agent"], "INSAne-Stays/1.0");
    assert.equal(params.get("countrycodes"), "us");
    assert.equal(params.get("limit"), "1");
    assert.equal(params.get("format"), "json");
  });

  test("retries with just the city, state and ZIP", async () => {
    fetchMock = mockFetch((url, options, n) =>
      n === 1 ? jsonResponse([]) : nominatimOk(37.33, -121.89)
    );

    assert.deepEqual(await geocodeAddress(SJSU), {
      latitude: 37.33,
      longitude: -121.89,
    });
    assert.equal(fetchMock.calls.length, 2);
    assert.equal(
      new URL(fetchMock.calls[1].url).searchParams.get("q"),
      "San Jose, CA, 95192"
    );
  });

  test("does not repeat the same query when there is no street", async () => {
    fetchMock = mockFetch(() => jsonResponse([]));

    assert.equal(
      await geocodeAddress({ city: "Atlantis", state: "ZZ" }),
      null
    );
    assert.equal(fetchMock.calls.length, 1);
  });

  test("returns null when OpenStreetMap errors on both tries", async () => {
    fetchMock = mockFetch(() => jsonResponse({}, 503));

    assert.equal(await geocodeAddress(SJSU), null);
    assert.equal(fetchMock.calls.length, 2);
  });

  test("returns null when the request throws", async () => {
    fetchMock = mockFetch(() => {
      throw new Error("timeout");
    });

    assert.equal(await geocodeAddress(SJSU), null);
  });

  test("returns null for unusable coordinates", async () => {
    fetchMock = mockFetch(() =>
      jsonResponse([{ lat: "not-a-number", lon: "1" }])
    );

    assert.equal(await geocodeAddress(SJSU), null);
  });
});

describe("geocodeAddress outside the US", () => {
  const KYOTO = {
    address: "Kiyomizu-dera",
    city: "Kyoto",
    state: null,
    zipCode: null,
    country: "jp",
  };

  test("limits Google results to the listing's country", async () => {
    fetchMock = mockFetch(() => googleOk(34.99, 135.78));

    const result = await geocodeAddress(KYOTO);

    const url = new URL(fetchMock.calls[0].url);
    assert.equal(url.searchParams.get("components"), "country:JP");
    assert.equal(url.searchParams.get("address"), "Kiyomizu-dera, Kyoto");
    assert.deepEqual(result, { latitude: 34.99, longitude: 135.78 });
  });

  test("limits OpenStreetMap results to the listing's country", async () => {
    restoreEnv();
    restoreEnv = setEnv({ GOOGLE_MAPS_SERVER_KEY: undefined });
    fetchMock = mockFetch(() => nominatimOk(34.99, 135.78));

    await geocodeAddress(KYOTO);

    const url = new URL(fetchMock.calls[0].url);
    assert.equal(url.hostname, NOMINATIM_HOST);
    assert.equal(url.searchParams.get("countrycodes"), "jp");
  });

  test("falls back to the US for a missing or invalid country", async () => {
    fetchMock = mockFetch(() => googleOk(37.33, -121.88));

    await geocodeAddress({ ...SJSU, country: "USA" });

    assert.equal(
      new URL(fetchMock.calls[0].url).searchParams.get("components"),
      "country:US"
    );
  });
});
