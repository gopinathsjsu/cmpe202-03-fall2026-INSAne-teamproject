import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, X } from "lucide-react";

import AddressAutocomplete from "../components/AddressAutocomplete";
import PropertyCard from "../components/PropertyCard";
import PropertyMap from "../components/PropertyMap";
import { countryName } from "../utils/countries";
import { filterByName } from "../utils/filterByName";
import { SORT_OPTIONS, sortProperties } from "../utils/sortProperties";
import { getBackendProperties } from "../services/backendProperties";

const RADIUS_OPTIONS_MILES = [5, 10, 25, 50, 100];
const DEFAULT_RADIUS_MILES = 25;

// ==========================================
// HELPER: GET TODAY'S DATE
// ==========================================
function getToday() {
  const now = new Date();

  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

// ==========================================
// HELPER: CALCULATE NIGHTS
// ==========================================
function calculateNights(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;

  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);

  return (end - start) / 86400000;
}

// ==========================================
// HOMEPAGE
// ==========================================
export default function Home() {
  // ==========================================
  // PROPERTY STATES
  // ==========================================
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // ==========================================
  // SEARCH STATES
  // ==========================================
  const [location, setLocation] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState(1);

  const [appliedFilters, setAppliedFilters] = useState(null);
  const [sortBy, setSortBy] = useState("default");
  const [nameQuery, setNameQuery] = useState("");
  const [error, setError] = useState("");

  // ==========================================
  // GOOGLE ADDRESS SEARCH STATES
  // ==========================================
  const navigate = useNavigate();

  // Set when a Google suggestion is chosen;
  // cleared when the location text is edited.
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [radiusMiles, setRadiusMiles] = useState(
    DEFAULT_RADIUS_MILES
  );

  const [nearbyProperties, setNearbyProperties] = useState([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyError, setNearbyError] = useState("");

  const searchPlace = appliedFilters?.place || null;

  // ==========================================
  // "SEARCH THIS AREA" STATES
  // Set from the map's visible area; replaces the
  // address search until cleared.
  // ==========================================
  const [areaBounds, setAreaBounds] = useState(null);
  const [areaProperties, setAreaProperties] = useState([]);
  const [areaLoading, setAreaLoading] = useState(false);
  const [areaError, setAreaError] = useState("");

  // ==========================================
  // LOAD APPROVED PROPERTIES FROM POSTGRESQL
  // ==========================================
  useEffect(() => {
    let active = true;

    async function loadProperties() {
      setLoading(true);
      setLoadError("");

      try {
        const data = await getBackendProperties();

        if (active) {
          setProperties(data);
        }
      } catch (err) {
        if (active) {
          setLoadError(
            err.message || "Failed to load properties."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadProperties();

    return () => {
      active = false;
    };
  }, []);

  // ==========================================
  // LOAD NEARBY PROPERTIES FOR ADDRESS SEARCH
  // ==========================================
  const searchLatitude = searchPlace?.latitude;
  const searchLongitude = searchPlace?.longitude;

  useEffect(() => {
    if (
      searchLatitude === undefined ||
      searchLongitude === undefined
    ) {
      return;
    }

    let active = true;

    async function loadNearbyProperties() {
      setNearbyLoading(true);
      setNearbyError("");

      try {
        const data = await getBackendProperties({
          latitude: searchLatitude,
          longitude: searchLongitude,
          radiusMiles,
        });

        if (active) {
          setNearbyProperties(data);
        }
      } catch (err) {
        if (active) {
          setNearbyError(
            err.message || "Failed to search nearby properties."
          );
        }
      } finally {
        if (active) {
          setNearbyLoading(false);
        }
      }
    }

    loadNearbyProperties();

    return () => {
      active = false;
    };
  }, [searchLatitude, searchLongitude, radiusMiles]);

  // ==========================================
  // LOAD PROPERTIES IN THE SEARCHED MAP AREA
  // The previous results stay on screen while
  // the new ones load, so the map never jumps.
  // ==========================================
  useEffect(() => {
    if (!areaBounds) {
      return;
    }

    let active = true;

    async function loadAreaProperties() {
      setAreaLoading(true);
      setAreaError("");

      try {
        const data = await getBackendProperties({
          bounds: areaBounds,
        });

        if (active) {
          setAreaProperties(data);
        }
      } catch (err) {
        if (active) {
          setAreaError(
            err.message || "Failed to search this area."
          );
        }
      } finally {
        if (active) {
          setAreaLoading(false);
        }
      }
    }

    loadAreaProperties();

    return () => {
      active = false;
    };
  }, [areaBounds]);

  function handleSearchArea(bounds) {
    // Keep showing the current results until
    // the first area search answers.
    if (!areaBounds) {
      setAreaProperties(sourceProperties);
    }

    setAreaBounds(bounds);

    // Searching an area means the user wants this
    // part of the map, so drop the name search.
    setNameQuery("");

    // The map area replaces any typed or chosen
    // location; dates and guests still apply.
    setLocation("");
    setSelectedPlace(null);

    if (appliedFilters) {
      setAppliedFilters({
        ...appliedFilters,
        location: "",
        place: null,
      });
    }
  }

  function clearAreaSearch() {
    setAreaBounds(null);
    setAreaProperties([]);
    setAreaError("");
  }

  // ==========================================
  // HANDLE LOCATION INPUT
  // ==========================================
  function handleLocationChange(event) {
    setLocation(event.target.value);

    // Typing replaces the chosen address.
    setSelectedPlace(null);
  }

  function handlePlaceSelect(place) {
    setLocation(place.formattedAddress);

    if (
      Number.isFinite(place.latitude) &&
      Number.isFinite(place.longitude)
    ) {
      setSelectedPlace({
        label: place.formattedAddress,
        latitude: place.latitude,
        longitude: place.longitude,
      });
    }
  }

  // ==========================================
  // HANDLE SEARCH
  // ==========================================
  function handleSearch(event) {
    event.preventDefault();
    setError("");

    if (checkIn || checkOut) {
      if (!checkIn || !checkOut) {
        setError(
          "Please select both check-in and check-out dates."
        );
        return;
      }

      const nights = calculateNights(checkIn, checkOut);

      if (checkIn < getToday()) {
        setError("Check-in cannot be in the past.");
        return;
      }

      if (
        !Number.isFinite(nights) ||
        nights < 1 ||
        nights > 14
      ) {
        setError(
          "Bookings must be between 1 and 14 nights."
        );
        return;
      }
    }

    const guestCount = Number(guests);

    if (
      !Number.isInteger(guestCount) ||
      guestCount < 1 ||
      guestCount > 20
    ) {
      setError("Please enter between 1 and 20 guests.");
      return;
    }

    // A new search replaces the map area search
    // and the name search.
    clearAreaSearch();
    setNameQuery("");

    setAppliedFilters({
      // A chosen Google address searches by
      // distance instead of matching text.
      location: selectedPlace
        ? ""
        : location.trim().toLowerCase(),
      place: selectedPlace,
      checkIn,
      checkOut,
      guests: guestCount,
    });
  }

  // ==========================================
  // RESET SEARCH
  // ==========================================
  function resetSearch() {
    setLocation("");
    setCheckIn("");
    setCheckOut("");
    setGuests(1);
    setAppliedFilters(null);
    setError("");
    setSelectedPlace(null);
    setNearbyProperties([]);
    setNearbyError("");
    clearAreaSearch();
  }

  // ==========================================
  // FILTER PROPERTIES
  // ==========================================
  const sourceProperties = areaBounds
    ? areaProperties
    : searchPlace
    ? nearbyProperties
    : properties;

  // A typed name searches every stay, not just
  // the map area or the searched location, since
  // the stay may be somewhere else on the map.
  const nameSearching = nameQuery.trim() !== "";
  const usesNearby = !nameSearching && !areaBounds && searchPlace;

  // An area search keeps the old results on
  // screen while loading, so it is not counted.
  const isLoading = loading || (usesNearby && nearbyLoading);

  const currentError =
    loadError ||
    (nameSearching
      ? ""
      : areaBounds
      ? areaError
      : searchPlace
      ? nearbyError
      : "");

  const hasEnoughRoom = (property) =>
    !appliedFilters ||
    Number(property.max_guests) >= appliedFilters.guests;

  const filteredProperties = sourceProperties.filter((property) => {
    if (!appliedFilters) {
      return true;
    }

    const locationText = [
      property.title,
      property.city,
      property.state,
      property.zip_code,
      property.country && property.country !== "US"
        ? countryName(property.country)
        : "",
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    const matchesLocation =
      !appliedFilters.location ||
      locationText.includes(appliedFilters.location);

    // Dates are validated here.
    // Overlapping reservations are prevented
    // by PostgreSQL when a customer books.
    return matchesLocation && hasEnoughRoom(property);
  });

  // The guest count still applies to a name
  // search; the map area and location do not.
  const namedProperties = nameSearching
    ? filterByName(properties.filter(hasEnoughRoom), nameQuery)
    : filteredProperties;

  // Hide the map area while searching by name, so
  // the map zooms to the matches instead.
  const mapArea = nameSearching ? null : areaBounds;

  const noNameMatches =
    nameSearching && namedProperties.length === 0;

  // The searches the name search is ignoring.
  const nameOverridesSearch =
    nameSearching &&
    Boolean(areaBounds || searchPlace || appliedFilters?.location);

  const sortedProperties = sortProperties(
    namedProperties,
    sortBy
  );

  return (
    <main className="rental-home">

      {/* ======================================
          HERO SECTION
      ====================================== */}
      <section className="hero-section">

        <div className="hero-content">
          <h1>
            Find your next unforgettable stay
          </h1>

          <p>
            Discover beautiful homes, unique
            getaways, and places you'll love
            with Insane Stays.
          </p>
        </div>

        {/* SEARCH BAR */}
        <form
          className="search-bar"
          onSubmit={handleSearch}
        >
          <div className="search-fields">

            {/* LOCATION */}
            <div className="search-field location-field">
              <label htmlFor="location">
                Where
              </label>

              <AddressAutocomplete
                id="location"
                type="text"
                placeholder="Address, city, state, or ZIP code"
                value={location}
                onChange={handleLocationChange}
                onPlaceSelect={handlePlaceSelect}
              />
            </div>

            {/* CHECK-IN */}
            <div className="search-field">
              <label htmlFor="checkIn">
                Check-in
              </label>

              <input
                id="checkIn"
                type="date"
                min={getToday()}
                value={checkIn}
                onChange={(event) =>
                  setCheckIn(event.target.value)
                }
              />
            </div>

            {/* CHECK-OUT */}
            <div className="search-field">
              <label htmlFor="checkOut">
                Check-out
              </label>

              <input
                id="checkOut"
                type="date"
                min={checkIn || getToday()}
                value={checkOut}
                onChange={(event) =>
                  setCheckOut(event.target.value)
                }
              />
            </div>

            {/* GUEST COUNT */}
            <div className="search-field guests-field">
              <label htmlFor="guests">
                Guests
              </label>

              <input
                id="guests"
                type="number"
                min="1"
                max="20"
                value={guests}
                onChange={(event) =>
                  setGuests(event.target.value)
                }
                required
              />
            </div>

            {/* SEARCH BUTTON */}
            <button
              type="submit"
              className="search-button"
            >
              Search
            </button>

          </div>

          {/* SEARCH ERROR */}
          {error && (
            <p
              className="search-error"
              role="alert"
            >
              {error}
            </p>
          )}

          {/* CLEAR SEARCH */}
          {appliedFilters && (
            <button
              type="button"
              onClick={resetSearch}
              className="reset-button"
            >
              Clear Search
            </button>
          )}

        </form>
      </section>

      {/* ======================================
          PROPERTY LISTINGS
      ====================================== */}
      <section className="listings-section">

        <div className="listings-heading">
          <div>
            <h2>
              {nameOverridesSearch
                ? "Stays matching your search"
                : areaBounds
                ? "Stays in this map area"
                : appliedFilters
                ? "Search Results"
                : "Explore Amazing Stays"}
            </h2>

            {nameOverridesSearch ? (
              <p className="area-search-summary">
                Searching every stay by name, not just{" "}
                {areaBounds ? "this map area" : "your location"}.{" "}
                <button
                  type="button"
                  className="link-button"
                  onClick={() => setNameQuery("")}
                >
                  {areaBounds ? "Back to map area" : "Back to results"}
                </button>
              </p>
            ) : areaBounds ? (
              <p className="area-search-summary">
                <span role="status">
                  {areaLoading
                    ? "Searching this area..."
                    : "Showing stays inside the map."}
                </span>{" "}
                <button
                  type="button"
                  className="link-button"
                  onClick={clearAreaSearch}
                >
                  Clear map area
                </button>
              </p>
            ) : searchPlace ? (
              <p className="nearby-search-summary">
                <label htmlFor="radius">Within</label>{" "}
                <select
                  id="radius"
                  value={radiusMiles}
                  onChange={(event) =>
                    setRadiusMiles(Number(event.target.value))
                  }
                >
                  {RADIUS_OPTIONS_MILES.map((miles) => (
                    <option key={miles} value={miles}>
                      {miles} miles
                    </option>
                  ))}
                </select>{" "}
                of {searchPlace.label}
              </p>
            ) : (
              <p>
                Browse verified, approved property listings.
              </p>
            )}
          </div>

          {!isLoading && !currentError && (
            <div className="listing-tools">
              {/* SEARCH BY NAME */}
              <div className="name-search">
                <label
                  htmlFor="name-search"
                  className="visually-hidden"
                >
                  Search by property name
                </label>

                <Search
                  className="name-search-icon"
                  size={15}
                  aria-hidden="true"
                />

                <input
                  id="name-search"
                  type="search"
                  placeholder="Search by name"
                  autoComplete="off"
                  value={nameQuery}
                  onChange={(event) =>
                    setNameQuery(event.target.value)
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      setNameQuery("");
                    }
                  }}
                />

                {nameQuery && (
                  <button
                    type="button"
                    className="name-search-clear"
                    aria-label="Clear name search"
                    onClick={() => setNameQuery("")}
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                )}
              </div>

              <label htmlFor="sort-by" className="sort-label">
                Sort by
              </label>
              <select
                id="sort-by"
                className="sort-select"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>

              <span
                className="listing-count"
                role="status"
              >
                {namedProperties.length}{" "}
                {namedProperties.length === 1
                  ? "property"
                  : "properties"}
              </span>
            </div>
          )}
        </div>

        {/* LOADING STATE */}
        {isLoading ? (
          <div className="empty-results">
            <h3>Loading properties...</h3>
            <p>Finding stays for your next trip.</p>
          </div>
        ) : currentError ? (

          /* ERROR STATE */
          <div className="empty-results">
            <h3>Unable to load properties</h3>
            <p role="alert">{currentError}</p>
            <p>
              Please make sure the backend is running
              on port 5001.
            </p>
          </div>
        ) : noNameMatches ? (

          /* NO NAME MATCHES */
          <div className="empty-results">
            <h3>No stays match "{nameQuery.trim()}"</h3>

            <p>Check the spelling or try part of the name.</p>

            <button
              type="button"
              className="primary-btn"
              onClick={() => setNameQuery("")}
            >
              Clear name search
            </button>
          </div>
        ) : mapArea && filteredProperties.length === 0 ? (

          /* EMPTY MAP AREA: keep the map so the
             user can move it and search again */
          <>
            <PropertyMap
              properties={[]}
              area={areaBounds}
              onSearchArea={handleSearchArea}
            />

            <div className="empty-results">
              <h3>No stays in this area</h3>
              <p>
                Zoom out or move the map, then search
                this area again.
              </p>

              <button
                type="button"
                className="primary-btn"
                onClick={clearAreaSearch}
              >
                Clear map area
              </button>
            </div>
          </>
        ) : namedProperties.length === 0 ? (

          /* EMPTY STATE */
          <div className="empty-results">
            <h3>No properties found</h3>

            <p>
              {searchPlace
                ? "Try a larger distance, another address, or adjust your guest count."
                : appliedFilters
                ? "Try another location or adjust your guest count."
                : "No approved properties are available yet."}
            </p>

            {appliedFilters && (
              <button
                type="button"
                className="primary-btn"
                onClick={resetSearch}
              >
                Clear Search
              </button>
            )}
          </div>
        ) : (

          <>
            {/* RESULTS MAP */}
            <PropertyMap
              properties={sortedProperties}
              area={mapArea}
              onSearchArea={handleSearchArea}
              onSelect={(property) =>
                navigate(`/properties/${property.id}`)
              }
            />

            {/* REAL PROPERTY GRID */}
            <div className="property-grid">
              {sortedProperties.map((property) => (
                <PropertyCard
                  key={property.id}
                  property={property}
                />
              ))}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
