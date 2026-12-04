import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Hospital,
  Pill,
  School,
  ShoppingCart,
} from "lucide-react";
import { getPropertyNearbyPlaces } from "../services/backendProperties";

// Display order, labels and icons for each category.
const CATEGORIES = [
  { key: "hospital", label: "Hospitals", Icon: Hospital },
  { key: "pharmacy", label: "Pharmacies", Icon: Pill },
  { key: "grocery", label: "Grocery stores", Icon: ShoppingCart },
  { key: "school", label: "Schools", Icon: School },
];

// While the backend is still looking places up,
// ask again a few times.
const RETRY_DELAY_MS = 5000;
const MAX_RETRIES = 6;

const formatDistance = (miles) =>
  miles < 0.1 ? "< 0.1 mi" : `${Number(miles).toFixed(1)} mi`;

// Rough travel time from the straight-line distance:
// walking (~3 mph) up to a mile, driving (~25 mph) beyond.
function formatTravelTime(miles) {
  const distance = Number(miles);

  if (!Number.isFinite(distance)) return "";

  if (distance <= 1) {
    return `~${Math.max(1, Math.round(distance * 20))} min walk`;
  }

  return `~${Math.max(1, Math.round(distance * 2.4))} min drive`;
}

function getMapsUrl(place) {
  const query = [place.name, place.address].filter(Boolean).join(", ");

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    query
  )}`;
}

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
      <div className="nearby-places-header">
        <h2 id="nearby-places-title">What's nearby</h2>
        <p>Essentials within a short trip of this listing.</p>
      </div>

      {message ? (
        <p className="map-note" role="status">
          {message}
        </p>
      ) : (
        <>
          <div className="nearby-places-grid">
            {groups.map(({ key, label, Icon, places }) => (
              <div
                key={key}
                className={`nearby-places-group nearby-places-group--${key}`}
              >
                <div className="nearby-group-header">
                  <span className="nearby-group-icon" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <h3>{label}</h3>
                  <span className="nearby-group-count">
                    {places.length} {places.length === 1 ? "place" : "places"}
                  </span>
                </div>

                <ul>
                  {places.map((place) => (
                    <li key={`${place.name}-${place.latitude}-${place.longitude}`}>
                      <a
                        className="nearby-place-link"
                        href={getMapsUrl(place)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${place.name}, ${formatDistance(
                          place.distanceMiles
                        )} away (opens Google Maps)`}
                      >
                        <span className="nearby-place-text">
                          <span className="nearby-place-name">
                            {place.name}
                            <ArrowUpRight
                              size={14}
                              className="nearby-place-arrow"
                              aria-hidden="true"
                            />
                          </span>
                          {place.address && (
                            <span className="nearby-place-address">
                              {place.address}
                            </span>
                          )}
                        </span>

                        <span className="nearby-place-distance">
                          <strong>{formatDistance(place.distanceMiles)}</strong>
                          <span>{formatTravelTime(place.distanceMiles)}</span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <p className="map-note nearby-places-note">
            Distances and times are estimated in a straight line from the listing.
          </p>
        </>
      )}
    </section>
  );
}

export default NearbyPlaces;
