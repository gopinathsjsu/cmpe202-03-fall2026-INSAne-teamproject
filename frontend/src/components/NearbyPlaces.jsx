import { useEffect, useState } from "react";
import { getPropertyNearbyPlaces } from "../services/backendProperties";

// Display order and labels for each category.
const CATEGORIES = [
  { key: "hospital", label: "Hospitals", icon: "🏥" },
  { key: "pharmacy", label: "Pharmacies", icon: "💊" },
  { key: "grocery", label: "Grocery Stores", icon: "🛒" },
  { key: "school", label: "Schools", icon: "🏫" },
];

// While the backend is still looking places up,
// ask again a few times.
const RETRY_DELAY_MS = 5000;
const MAX_RETRIES = 6;

const formatDistance = (miles) =>
  miles < 0.1 ? "< 0.1 mi" : `${Number(miles).toFixed(1)} mi`;

// ==========================================
// NEARBY PLACES
// Shows what is around a listing. Found
// automatically from the listing's address;
// hosts do not enter any of this.
// ==========================================
function NearbyPlaces({ propertyId }) {
  const [state, setState] = useState({
    status: "loading",
    places: [],
  });

  useEffect(() => {
    let cancelled = false;
    let timer;

    async function load(attempt) {
      try {
        const result = await getPropertyNearbyPlaces(propertyId);

        if (cancelled) return;

        if (result.status !== "pending") {
          setState(result);
        } else if (attempt < MAX_RETRIES) {
          setState(result);
          timer = setTimeout(
            () => load(attempt + 1),
            RETRY_DELAY_MS
          );
        } else {
          // Still not ready after every retry: stop
          // showing the loading message.
          setState({ status: "unavailable", places: [] });
        }
      } catch {
        if (!cancelled) {
          setState({ status: "unavailable", places: [] });
        }
      }
    }

    load(0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [propertyId]);

  // Listings without a known location have
  // nothing to show.
  if (state.status === "no_location") {
    return null;
  }

  const groups = CATEGORIES.map((category) => ({
    ...category,
    places: state.places.filter(
      (place) => place.category === category.key
    ),
  })).filter((group) => group.places.length > 0);

  let message = null;

  if (state.status === "loading" || state.status === "pending") {
    message = "Finding places near this listing...";
  } else if (state.status === "unavailable") {
    message = "Nearby places are unavailable right now.";
  } else if (groups.length === 0) {
    message = "No hospitals, pharmacies, schools, or grocery stores found nearby.";
  }

  return (
    <section
      className="nearby-places"
      aria-labelledby="nearby-places-title"
    >
      <h2 id="nearby-places-title">What's Nearby</h2>

      {message ? (
        <p className="map-note" role="status">
          {message}
        </p>
      ) : (
        <>
          <div className="nearby-places-grid">
            {groups.map((group) => (
              <div key={group.key} className="nearby-places-group">
                <h3>
                  <span aria-hidden="true">{group.icon}</span>{" "}
                  {group.label}
                </h3>

                <ul>
                  {group.places.map((place) => (
                    <li key={`${place.name}-${place.latitude}-${place.longitude}`}>
                      <span className="nearby-place-name">
                        {place.name}
                        {place.address && (
                          <span className="nearby-place-address">
                            {place.address}
                          </span>
                        )}
                      </span>
                      <span className="nearby-place-distance">
                        {formatDistance(place.distanceMiles)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <p className="map-note">
            Distances are straight-line from the listing.
          </p>
        </>
      )}
    </section>
  );
}

export default NearbyPlaces;
