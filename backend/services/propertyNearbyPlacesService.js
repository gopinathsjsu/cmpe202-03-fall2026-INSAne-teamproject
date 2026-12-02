const { pool } = require("../config/db");
const { findNearbyPlaces } = require("./nearbyPlacesService");

// Re-check places this often; businesses open
// and close, but not daily.
const REFRESH_AFTER_DAYS = 30;

// How long a page view waits for a fresh lookup
// before answering "pending" (the lookup keeps
// running and the client asks again).
const WAIT_FOR_LOOKUP_MS = 8000;

// One lookup per property at a time, so a burst
// of page views does not hit the provider twice.
const inFlight = new Map();

// ==========================================
// REFRESH PROPERTY NEARBY PLACES
// Looks up places around the property's exact
// coordinates and replaces the stored list.
// Resolves to true when the list was stored.
// ==========================================
async function refreshNearbyPlaces({ id, latitude, longitude }) {
  const places = await findNearbyPlaces({ latitude, longitude });

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Only store the result if the property has
    // not moved while the lookup was in progress.
    const marked = await client.query(
      `UPDATE properties
       SET nearby_places_updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
         AND latitude = $2
         AND longitude = $3
       RETURNING id`,
      [id, latitude, longitude]
    );

    if (marked.rows.length === 0) {
      await client.query("ROLLBACK");
      return false;
    }

    await client.query(
      "DELETE FROM property_nearby_places WHERE property_id = $1",
      [id]
    );

    for (const place of places) {
      await client.query(
        `INSERT INTO property_nearby_places (
           property_id, category, name, address,
           latitude, longitude, distance_miles, source
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          id,
          place.category,
          place.name.slice(0, 255),
          place.address,
          place.latitude,
          place.longitude,
          Math.round(place.distanceMiles * 10) / 10,
          place.source,
        ]
      );
    }

    await client.query("COMMIT");
    return true;

  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;

  } finally {
    client.release();
  }
}

function refreshOnce(property) {
  const key = String(property.id);

  if (!inFlight.has(key)) {
    inFlight.set(
      key,
      refreshNearbyPlaces(property).finally(() =>
        inFlight.delete(key)
      )
    );
  }

  return inFlight.get(key);
}

// ==========================================
// QUEUE NEARBY PLACES REFRESH
// Runs in the background, e.g. right after a
// listing is geocoded, so hosts never wait.
// ==========================================
function queueNearbyPlacesRefresh(property) {
  refreshOnce(property).catch((error) => {
    console.error(
      "Nearby places refresh failed:",
      error.message
    );
  });
}

// ==========================================
// GET PROPERTY NEARBY PLACES
// Returns the stored list, looking it up first
// when it is missing or out of date.
// Resolves to { status, places } where status is
// "ok", "pending", "no_location", or "unavailable".
// ==========================================
async function getNearbyPlaces(propertyId) {
  const result = await pool.query(
    `SELECT id, latitude, longitude,
            (
              nearby_places_updated_at IS NULL
              OR nearby_places_updated_at <
                CURRENT_TIMESTAMP - make_interval(days => $2)
            ) AS stale
     FROM properties
     WHERE id = $1`,
    [propertyId, REFRESH_AFTER_DAYS]
  );

  const property = result.rows[0];

  if (!property || property.latitude === null) {
    return { status: "no_location", places: [] };
  }

  let status = "ok";

  if (property.stale) {
    let timer;

    const timedOut = new Promise((resolve) => {
      timer = setTimeout(
        () => resolve("pending"),
        WAIT_FOR_LOOKUP_MS
      );
    });

    try {
      const outcome = await Promise.race([
        refreshOnce(property),
        timedOut,
      ]);

      if (outcome === "pending") {
        status = "pending";
      }
    } catch (error) {
      console.error(
        "Nearby places lookup failed:",
        error.message
      );
      status = "unavailable";
    } finally {
      clearTimeout(timer);
    }
  }

  const places = await pool.query(
    `SELECT category, name, address,
            latitude, longitude,
            distance_miles::float8 AS distance_miles
     FROM property_nearby_places
     WHERE property_id = $1
     ORDER BY category, distance_miles, name`,
    [propertyId]
  );

  // Fall back to an older stored list if the
  // refresh failed or is slow but one exists.
  if (status !== "ok" && places.rows.length > 0) {
    status = "ok";
  }

  return { status, places: places.rows };
}

module.exports = {
  getNearbyPlaces,
  queueNearbyPlacesRefresh,
  refreshNearbyPlaces,
};
