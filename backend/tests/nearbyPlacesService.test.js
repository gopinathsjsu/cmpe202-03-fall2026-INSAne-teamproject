const { test, describe, beforeEach, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");

const { jsonResponse, mockFetch, setEnv } = require("./helpers");
const { resetGoogleUsage } = require("../services/googleUsage");
const {
  CATEGORY_KEYS,
  distanceMiles,
  findNearbyPlaces,
} = require("../services/nearbyPlacesService");

const ORIGIN = { latitude: 37.3382, longitude: -121.8863 };

const isGoogle = (url) => url.includes("places.googleapis.com");

// A Google place about `offset` degrees north of the origin.
const googlePlace = (name, offset) => ({
  displayName: { text: name },
  shortFormattedAddress: `${name} St`,
  location: {
    latitude: ORIGIN.latitude + offset,
    longitude: ORIGIN.longitude,
  },
});

// An OpenStreetMap element about `offset` degrees north.
const osmElement = (tags, offset = 0.01) => ({
  lat: ORIGIN.latitude + offset,
  lon: ORIGIN.longitude,
  tags,
});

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

describe("distanceMiles", () => {
  test("is zero for the same point", () => {
    assert.equal(distanceMiles(37.3, -121.9, 37.3, -121.9), 0);
  });

  test("matches the known San Francisco to Los Angeles distance", () => {
    const miles = distanceMiles(37.7749, -122.4194, 34.0522, -118.2437);

    assert.ok(Math.abs(miles - 347) < 3, `got ${miles}`);
  });

  test("is the same in both directions", () => {
    const forward = distanceMiles(30.27, -97.74, 37.34, -121.89);
    const back = distanceMiles(37.34, -121.89, 30.27, -97.74);

    assert.ok(Math.abs(forward - back) < 1e-9);
  });
});

test("exposes the four place categories", () => {
  assert.deepEqual(CATEGORY_KEYS, [
    "hospital",
    "pharmacy",
    "school",
    "grocery",
  ]);
});

describe("findNearbyPlaces with Google", () => {
  test("makes one Places request per category with the key", async () => {
    fetchMock = mockFetch(() => jsonResponse({ places: [] }));

    await findNearbyPlaces(ORIGIN);

    assert.equal(fetchMock.calls.length, 4);

    for (const call of fetchMock.calls) {
      assert.ok(isGoogle(call.url));
      assert.equal(call.options.method, "POST");
      assert.equal(call.options.headers["X-Goog-Api-Key"], "test-key");
    }

    const types = fetchMock.calls.map(
      (call) => JSON.parse(call.options.body).includedTypes[0]
    );
    assert.deepEqual(types.sort(), [
      "hospital",
      "pharmacy",
      "primary_school",
      "supermarket",
    ]);
  });

  test("centres every search on the listing", async () => {
    fetchMock = mockFetch(() => jsonResponse({ places: [] }));

    await findNearbyPlaces(ORIGIN);

    for (const call of fetchMock.calls) {
      const circle = JSON.parse(call.options.body).locationRestriction
        .circle;

      assert.deepEqual(circle.center, ORIGIN);
      assert.ok(circle.radius > 0);
    }
  });

  test("returns places tagged by category, closest first", async () => {
    fetchMock = mockFetch((url, options) => {
      const type = JSON.parse(options.body).includedTypes[0];

      return jsonResponse({
        places:
          type === "pharmacy"
            ? [googlePlace("Far Pharmacy", 0.05), googlePlace("Near Pharmacy", 0.01)]
            : [],
      });
    });

    const places = await findNearbyPlaces(ORIGIN);

    assert.deepEqual(
      places.map((place) => place.name),
      ["Near Pharmacy", "Far Pharmacy"]
    );
    assert.equal(places[0].category, "pharmacy");
    assert.equal(places[0].source, "google");
    assert.equal(places[0].address, "Near Pharmacy St");
    assert.ok(places[0].distanceMiles < places[1].distanceMiles);
  });

  test("keeps at most 3 places per category", async () => {
    fetchMock = mockFetch((url, options) => {
      const type = JSON.parse(options.body).includedTypes[0];

      return jsonResponse({
        places:
          type === "hospital"
            ? [1, 2, 3, 4, 5].map((n) => googlePlace(`Hospital ${n}`, n / 100))
            : [],
      });
    });

    const places = await findNearbyPlaces(ORIGIN);

    assert.deepEqual(
      places.map((place) => place.name),
      ["Hospital 1", "Hospital 2", "Hospital 3"]
    );
  });

  test("drops duplicate places", async () => {
    fetchMock = mockFetch((url, options) => {
      const type = JSON.parse(options.body).includedTypes[0];

      return jsonResponse({
        places:
          type === "hospital"
            ? [googlePlace("Same Hospital", 0.01), googlePlace("Same Hospital", 0.01)]
            : [],
      });
    });

    const places = await findNearbyPlaces(ORIGIN);

    assert.equal(places.length, 1);
  });

  test("skips places with no name or no coordinates", async () => {
    fetchMock = mockFetch((url, options) => {
      const type = JSON.parse(options.body).includedTypes[0];

      return jsonResponse({
        places:
          type === "hospital"
            ? [
                { location: { latitude: 1, longitude: 2 } },
                { displayName: { text: "No Location" } },
                googlePlace("Good Hospital", 0.01),
              ]
            : [],
      });
    });

    const places = await findNearbyPlaces(ORIGIN);

    assert.deepEqual(
      places.map((place) => place.name),
      ["Good Hospital"]
    );
  });

  test("uses a null address when Google gives none", async () => {
    fetchMock = mockFetch((url, options) => {
      const type = JSON.parse(options.body).includedTypes[0];

      return jsonResponse({
        places:
          type === "hospital"
            ? [
                {
                  displayName: { text: "No Address Hospital" },
                  location: { latitude: 37.34, longitude: -121.88 },
                },
              ]
            : [],
      });
    });

    const [place] = await findNearbyPlaces(ORIGIN);

    assert.equal(place.address, null);
  });
});

describe("findNearbyPlaces fallback to OpenStreetMap", () => {
  const overpassOk = (...elements) => jsonResponse({ elements });

  test("uses OpenStreetMap when Google fails", async () => {
    fetchMock = mockFetch((url) =>
      isGoogle(url)
        ? jsonResponse({}, 403)
        : overpassOk(osmElement({ amenity: "hospital", name: "OSM Hospital" }))
    );

    const places = await findNearbyPlaces(ORIGIN);

    assert.deepEqual(
      places.map((place) => [place.name, place.source]),
      [["OSM Hospital", "osm"]]
    );
    assert.ok(console.error.mock.callCount() >= 1);
  });

  test("uses OpenStreetMap when there is no key", async () => {
    delete process.env.GOOGLE_MAPS_SERVER_KEY;
    fetchMock = mockFetch(() =>
      overpassOk(osmElement({ amenity: "pharmacy", name: "OSM Pharmacy" }))
    );

    const places = await findNearbyPlaces(ORIGIN);

    assert.equal(places[0].source, "osm");
    assert.equal(fetchMock.calls.some((call) => isGoogle(call.url)), false);
  });

  test("uses OpenStreetMap once the daily Google limit is reached", async () => {
    process.env.GOOGLE_DAILY_LIMIT = "3";
    fetchMock = mockFetch(() =>
      overpassOk(osmElement({ amenity: "school", name: "OSM School" }))
    );

    const places = await findNearbyPlaces(ORIGIN);

    assert.equal(places[0].source, "osm");
    assert.equal(fetchMock.calls.some((call) => isGoogle(call.url)), false);
  });

  test("maps OpenStreetMap tags to categories", async () => {
    delete process.env.GOOGLE_MAPS_SERVER_KEY;
    fetchMock = mockFetch(() =>
      overpassOk(
        osmElement({ amenity: "hospital", name: "H" }, 0.01),
        osmElement({ amenity: "pharmacy", name: "P" }, 0.01),
        osmElement({ amenity: "school", name: "S" }, 0.01),
        osmElement({ shop: "supermarket", name: "G1" }, 0.01),
        osmElement({ shop: "grocery", name: "G2" }, 0.02)
      )
    );

    const places = await findNearbyPlaces(ORIGIN);

    assert.deepEqual(
      places.map((place) => [place.category, place.name]),
      [
        ["hospital", "H"],
        ["pharmacy", "P"],
        ["school", "S"],
        ["grocery", "G1"],
        ["grocery", "G2"],
      ]
    );
  });

  test("builds an address from the OpenStreetMap tags", async () => {
    delete process.env.GOOGLE_MAPS_SERVER_KEY;
    fetchMock = mockFetch(() =>
      overpassOk(
        osmElement({
          amenity: "pharmacy",
          name: "Full Address",
          "addr:housenumber": "12",
          "addr:street": "Main St",
          "addr:city": "San Jose",
        }),
        osmElement(
          { amenity: "pharmacy", name: "Street Only", "addr:street": "Oak Ave" },
          0.02
        ),
        osmElement({ amenity: "pharmacy", name: "No Address" }, 0.03)
      )
    );

    const places = await findNearbyPlaces(ORIGIN);

    assert.deepEqual(
      places.map((place) => place.address),
      ["12 Main St, San Jose", "Oak Ave", null]
    );
  });

  test("reads the centre point of ways and relations", async () => {
    delete process.env.GOOGLE_MAPS_SERVER_KEY;
    fetchMock = mockFetch(() =>
      overpassOk({
        center: { lat: 37.34, lon: -121.89 },
        tags: { amenity: "hospital", name: "Big Hospital" },
      })
    );

    const [place] = await findNearbyPlaces(ORIGIN);

    assert.equal(place.latitude, 37.34);
    assert.equal(place.longitude, -121.89);
  });

  test("skips elements it cannot use", async () => {
    delete process.env.GOOGLE_MAPS_SERVER_KEY;
    fetchMock = mockFetch(() =>
      overpassOk(
        osmElement({ amenity: "pharmacy" }),
        osmElement({ amenity: "cafe", name: "Coffee" }),
        { tags: { amenity: "school", name: "No Position" } },
        osmElement({ amenity: "school", name: "Valid School" })
      )
    );

    const places = await findNearbyPlaces(ORIGIN);

    assert.deepEqual(
      places.map((place) => place.name),
      ["Valid School"]
    );
  });

  test("returns an empty list when nothing is found", async () => {
    delete process.env.GOOGLE_MAPS_SERVER_KEY;
    fetchMock = mockFetch(() => jsonResponse({}));

    assert.deepEqual(await findNearbyPlaces(ORIGIN), []);
  });

  test("tries the next Overpass server when one fails", async () => {
    delete process.env.GOOGLE_MAPS_SERVER_KEY;
    fetchMock = mockFetch((url, options, n) =>
      n === 1
        ? jsonResponse({}, 504)
        : overpassOk(osmElement({ amenity: "hospital", name: "Backup Hospital" }))
    );

    const places = await findNearbyPlaces(ORIGIN);

    assert.equal(fetchMock.calls.length, 2);
    assert.notEqual(fetchMock.calls[0].url, fetchMock.calls[1].url);
    assert.equal(places[0].name, "Backup Hospital");
  });

  test("throws when every provider fails", async () => {
    delete process.env.GOOGLE_MAPS_SERVER_KEY;
    fetchMock = mockFetch(() => {
      throw new Error("everything is down");
    });

    await assert.rejects(findNearbyPlaces(ORIGIN), /everything is down/);
  });

  test("identifies itself to Overpass", async () => {
    delete process.env.GOOGLE_MAPS_SERVER_KEY;
    fetchMock = mockFetch(() => overpassOk());

    await findNearbyPlaces(ORIGIN);

    assert.match(
      fetchMock.calls[0].options.headers["User-Agent"],
      /InsaneStays/
    );
  });
});
