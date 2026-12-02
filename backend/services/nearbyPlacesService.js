// ==========================================
// NEARBY PLACES SERVICE
// Finds hospitals, pharmacies, schools, and
// grocery stores around a set of coordinates.
//
// Uses Google Places API (New) when
// GOOGLE_MAPS_SERVER_KEY is set, and falls back
// to OpenStreetMap (Overpass API, no key needed)
// when it is not set or Google fails.
// ==========================================

const { tryUseGoogle } = require("./googleUsage");

const GOOGLE_NEARBY_URL =
  "https://places.googleapis.com/v1/places:searchNearby";
// Public Overpass servers are free but can be
// busy, so a second one is tried if the first fails.
const OVERPASS_URLS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

const GOOGLE_TIMEOUT_MS = 10000;
const OVERPASS_TIMEOUT_MS = 30000;
const MAX_PER_CATEGORY = 3;

// Search radius and provider types per category.
const CATEGORIES = [
  {
    key: "hospital",
    radiusMeters: 10000,
    googleTypes: ["hospital"],
    osmFilters: ['["amenity"="hospital"]'],
  },
  {
    key: "pharmacy",
    radiusMeters: 5000,
    googleTypes: ["pharmacy", "drugstore"],
    osmFilters: ['["amenity"="pharmacy"]'],
  },
  {
    key: "school",
    radiusMeters: 3000,
    googleTypes: [
      "primary_school",
      "secondary_school",
      "school",
    ],
    osmFilters: ['["amenity"="school"]'],
  },
  {
    key: "grocery",
    radiusMeters: 5000,
    googleTypes: ["supermarket", "grocery_store"],
    osmFilters: [
      '["shop"="supermarket"]',
      '["shop"="grocery"]',
    ],
  },
];

const CATEGORY_KEYS = CATEGORIES.map((c) => c.key);

// Great-circle distance in miles.
function distanceMiles(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) ** 2;

  return 3958.8 * 2 * Math.asin(Math.sqrt(a));
}

// Keep the closest few per category, one row per
// place (some places match two categories).
function pickClosest(places, origin) {
  const seen = new Set();

  return CATEGORIES.flatMap(({ key }) =>
    places
      .filter((place) => place.category === key)
      .map((place) => ({
        ...place,
        distanceMiles: distanceMiles(
          origin.latitude,
          origin.longitude,
          place.latitude,
          place.longitude
        ),
      }))
      .sort((a, b) => a.distanceMiles - b.distanceMiles)
      .filter((place) => {
        const id = `${place.name}|${place.latitude.toFixed(4)}|${place.longitude.toFixed(4)}`;
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      })
      .slice(0, MAX_PER_CATEGORY)
  );
}

// ==========================================
// GOOGLE PLACES API (NEW)
// One Nearby Search request per category.
// ==========================================
async function searchGoogle({ latitude, longitude }) {
  const results = await Promise.all(
    CATEGORIES.map(async (category) => {
      const response = await fetch(GOOGLE_NEARBY_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": process.env.GOOGLE_MAPS_SERVER_KEY,
          "X-Goog-FieldMask":
            "places.displayName,places.shortFormattedAddress,places.location",
        },
        body: JSON.stringify({
          includedTypes: category.googleTypes,
          maxResultCount: MAX_PER_CATEGORY * 2,
          rankPreference: "DISTANCE",
          locationRestriction: {
            circle: {
              center: { latitude, longitude },
              radius: category.radiusMeters,
            },
          },
        }),
        signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
      });

      if (!response.ok) {
        const body = await response.text().catch(() => "");
        throw new Error(
          `Google Places HTTP ${response.status} ${body.slice(0, 200)}`
        );
      }

      const data = await response.json();

      return (data.places || [])
        .filter(
          (place) =>
            place.displayName?.text &&
            Number.isFinite(place.location?.latitude) &&
            Number.isFinite(place.location?.longitude)
        )
        .map((place) => ({
          category: category.key,
          name: place.displayName.text,
          address: place.shortFormattedAddress || null,
          latitude: place.location.latitude,
          longitude: place.location.longitude,
          source: "google",
        }));
    })
  );

  return results.flat();
}

// ==========================================
// OPENSTREETMAP (OVERPASS API)
// One request for all categories.
// ==========================================
function osmAddress(tags) {
  const street = [tags["addr:housenumber"], tags["addr:street"]]
    .filter(Boolean)
    .join(" ");

  const parts = [street, tags["addr:city"]].filter(Boolean);

  return parts.length > 0 ? parts.join(", ") : null;
}

function osmCategory(tags) {
  if (tags.amenity === "hospital") return "hospital";
  if (tags.amenity === "pharmacy") return "pharmacy";
  if (tags.amenity === "school") return "school";
  if (tags.shop === "supermarket" || tags.shop === "grocery") {
    return "grocery";
  }
  return null;
}

async function searchOpenStreetMap({ latitude, longitude }) {
  const statements = CATEGORIES.flatMap((category) =>
    category.osmFilters.map(
      (filter) =>
        `nwr${filter}["name"](around:${category.radiusMeters},${latitude},${longitude});`
    )
  );

  const query = `[out:json][timeout:25];(${statements.join("")});out center tags;`;

  let data;
  let lastError;

  for (const url of OVERPASS_URLS) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          // Overpass asks clients to identify themselves.
          "User-Agent": "InsaneStays/1.0 (student project)",
        },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(OVERPASS_TIMEOUT_MS),
      });

      if (!response.ok) {
        throw new Error(`Overpass HTTP ${response.status}`);
      }

      data = await response.json();
      break;
    } catch (error) {
      lastError = error;
    }
  }

  if (!data) {
    throw lastError;
  }

  return (data.elements || [])
    .map((element) => {
      const tags = element.tags || {};
      const lat = element.lat ?? element.center?.lat;
      const lng = element.lon ?? element.center?.lon;
      const category = osmCategory(tags);

      if (
        !category ||
        !tags.name ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng)
      ) {
        return null;
      }

      return {
        category,
        name: tags.name,
        address: osmAddress(tags),
        latitude: lat,
        longitude: lng,
        source: "osm",
      };
    })
    .filter(Boolean);
}

// ==========================================
// FIND NEARBY PLACES
// Resolves to an array of places, closest
// first within each category. Throws only
// when every provider failed.
// ==========================================
async function findNearbyPlaces(origin) {
  if (
    process.env.GOOGLE_MAPS_SERVER_KEY &&
    tryUseGoogle(CATEGORIES.length)
  ) {
    try {
      return pickClosest(await searchGoogle(origin), origin);
    } catch (error) {
      console.error(
        "Google nearby search failed, using OpenStreetMap:",
        error.message
      );
    }
  }

  return pickClosest(await searchOpenStreetMap(origin), origin);
}

module.exports = {
  CATEGORY_KEYS,
  distanceMiles,
  findNearbyPlaces,
};
