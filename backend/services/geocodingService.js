// ==========================================
// GEOCODING SERVICE
// Converts a property address into coordinates.
// Uses Google when GOOGLE_MAPS_SERVER_KEY is set,
// otherwise (or if Google fails) OpenStreetMap
// Nominatim, which is free and needs no key.
// ==========================================

const GEOCODE_URL =
  "https://maps.googleapis.com/maps/api/geocode/json";

const NOMINATIM_URL =
  "https://nominatim.openstreetmap.org/search";

// Google should answer well within this limit.
const REQUEST_TIMEOUT_MS = 5000;

const { tryUseGoogle } = require("./googleUsage");

const hasGoogleKey = () =>
  Boolean(process.env.GOOGLE_MAPS_SERVER_KEY);

// Geocoding always works: Nominatim is the fallback.
const isGeocodingEnabled = () => true;

// Build one address string from the property fields.
// Returns null when there is nothing to look up.
function buildAddressQuery({
  address,
  city,
  state,
  zipCode,
}) {
  const parts = [address, city, state, zipCode]
    .map((part) =>
      typeof part === "string" ? part.trim() : ""
    )
    .filter(Boolean);

  return parts.length > 0 ? parts.join(", ") : null;
}

// The listing's ISO country code; US when
// missing or invalid.
function countryCodeOf(location) {
  const code =
    typeof location?.country === "string"
      ? location.country.trim().toUpperCase()
      : "";

  return /^[A-Z]{2}$/.test(code) ? code : "US";
}

// ==========================================
// GEOCODE ADDRESS
// Resolves to { latitude, longitude } or null.
// Results are limited to the listing's country.
// Never throws: a failed lookup must not block
// a host from saving a listing.
// ==========================================
async function geocodeAddress(location) {
  const query = buildAddressQuery(location);

  if (!query) {
    return null;
  }

  const country = countryCodeOf(location);

  if (hasGoogleKey() && tryUseGoogle()) {
    const google = await geocodeWithGoogle(query, country);

    if (google) {
      return google;
    }
  }

  const found = await geocodeWithNominatim(query, country);

  if (found) {
    return found;
  }

  // Street not in OpenStreetMap: use the city/ZIP area.
  const area = buildAddressQuery({
    city: location.city,
    state: location.state,
    zipCode: location.zipCode,
  });

  return area && area !== query
    ? geocodeWithNominatim(area, country)
    : null;
}

async function geocodeWithGoogle(query, country) {
  const params = new URLSearchParams({
    address: query,
    components: `country:${country}`,
    key: process.env.GOOGLE_MAPS_SERVER_KEY,
  });

  try {
    const response = await fetch(
      `${GEOCODE_URL}?${params}`,
      {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }
    );

    if (!response.ok) {
      console.error(
        "Geocoding HTTP error:",
        response.status
      );
      return null;
    }

    const data = await response.json();

    if (data.status === "ZERO_RESULTS") {
      return null;
    }

    if (data.status !== "OK") {
      console.error(
        "Geocoding error:",
        data.status,
        data.error_message || ""
      );
      return null;
    }

    const { lat, lng } =
      data.results?.[0]?.geometry?.location || {};

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng)
    ) {
      return null;
    }

    return { latitude: lat, longitude: lng };

  } catch (error) {
    console.error("Geocoding request failed:", error.message);
    return null;
  }
}

// Free fallback. Nominatim asks for a User-Agent
// and at most one request per second.
async function geocodeWithNominatim(query, country) {
  const params = new URLSearchParams({
    q: query,
    format: "json",
    limit: "1",
    countrycodes: country.toLowerCase(),
  });

  try {
    const response = await fetch(
      `${NOMINATIM_URL}?${params}`,
      {
        headers: { "User-Agent": "INSAne-Stays/1.0" },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }
    );

    if (!response.ok) {
      console.error(
        "Nominatim HTTP error:",
        response.status
      );
      return null;
    }

    const data = await response.json();
    const latitude = Number(data?.[0]?.lat);
    const longitude = Number(data?.[0]?.lon);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    ) {
      return null;
    }

    return { latitude, longitude };

  } catch (error) {
    console.error("Nominatim request failed:", error.message);
    return null;
  }
}

module.exports = {
  buildAddressQuery,
  geocodeAddress,
  hasGoogleKey,
  isGeocodingEnabled,
};
