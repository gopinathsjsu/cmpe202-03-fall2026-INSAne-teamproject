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
// HIGHEST RATED SORT CONFIGURATION
// ==========================================
// Use a separate value to avoid changing any
// of the team's existing sorting options.
const HIGHEST_RATED_SORT = "highest-rated";

const ALL_SORT_OPTIONS = [
  ...SORT_OPTIONS.filter(
    (option) => option.value !== HIGHEST_RATED_SORT
  ),
  {
    value: HIGHEST_RATED_SORT,
    label: "Highest Rated",
  },
];

// ==========================================
// HELPER: SORT BY CUSTOMER REVIEWS
// ==========================================
// 1. Highest average star rating first
// 2. Most reviews when ratings are equal
// 3. Properties without reviews last
// 4. Preserve original order for remaining ties
function sortByHighestRating(properties) {
  return [...properties].sort((a, b) => {
    const aCount = Number(a.review_count) || 0;
    const bCount = Number(b.review_count) || 0;

    const aRating =
      aCount > 0 && a.average_rating != null
        ? Number(a.average_rating)
        : -1;

    const bRating =
      bCount > 0 && b.average_rating != null
        ? Number(b.average_rating)
        : -1;

    if (aRating !== bRating) {
      return bRating - aRating;
    }

    if (aCount !== bCount) {
      return bCount - aCount;
    }

    return 0;
  });
}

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

  // Set when a Google suggestion is chosen.
  // Clear when the location text changes.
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
  // LOAD APPROVED PROPERTIES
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
  // LOAD NEARBY PROPERTIES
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
            err.message ||
              "Failed to search nearby properties."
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
  // HANDLE LOCATION INPUT
  // ==========================================
  function handleLocationChange(event) {
    setLocation(event.target.value);

    // Typing replaces the chosen Google address.
    setSelectedPlace(null);
  }

  // ==========================================
  // HANDLE GOOGLE PLACE SELECTION
  // ==========================================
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

    // ======================================
    // VALIDATE BOOKING DATES
    // ======================================
    if (checkIn || checkOut) {
      if (!checkIn || !checkOut) {
        setError(
          "Please select both check-in and check-out dates."
        );
        return;
      }

      const nights = calculateNights(
        checkIn,
        checkOut
      );

      if (checkIn < getToday()) {
        setError(
          "Check-in cannot be in the past."
        );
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

    // ======================================
    // VALIDATE NUMBER OF GUESTS
    // ======================================
    const guestCount = Number(guests);

    if (
      !Number.isInteger(guestCount) ||
      guestCount < 1 ||
      guestCount > 20
    ) {
      setError(
        "Please enter between 1 and 20 guests."
      );
      return;
    }

    // A new search replaces the map area search
    // and the name search.
    clearAreaSearch();
    setNameQuery("");

    // ======================================
    // APPLY SEARCH FILTERS
    // ======================================
    setAppliedFilters({
      // Google address search uses coordinates.
      // Manual search uses matching text.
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
  // CHOOSE PROPERTY DATA SOURCE
  // ==========================================
  const sourceProperties = areaBounds
    ? areaProperties
    : searchPlace
    ? nearbyProperties
    : properties;

  const isLoading = loading || (searchPlace && nearbyLoading);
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

  // ==========================================
  // FILTER PROPERTIES
  // ==========================================
  const filteredProperties = sourceProperties.filter(
    (property) => {
      if (!appliedFilters) {
        return true;
      }

    const locationText = [
      property.title,
      property.city,
      property.state,
      property.zip_code,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

      const matchesLocation =
        !appliedFilters.location ||
        locationText.includes(
          appliedFilters.location
        );

    const matchesGuests =
      Number(property.max_guests) >= appliedFilters.guests;

    // Dates are validated here.
    // Overlapping reservations are prevented
    // by PostgreSQL when a customer books.
    return matchesLocation && matchesGuests;
  });

  const sortedProperties = sortProperties(
    filteredProperties,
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

        {/* ==================================
            SEARCH BAR
        ================================== */}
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

            {searchPlace ? (
              <p className="nearby-search-summary">
                <label htmlFor="radius">
                  Within
                </label>{" "}

                <select
                  id="radius"
                  value={radiusMiles}
                  onChange={(event) =>
                    setRadiusMiles(
                      Number(event.target.value)
                    )
                  }
                >
                  {RADIUS_OPTIONS_MILES.map(
                    (miles) => (
                      <option
                        key={miles}
                        value={miles}
                      >
                        {miles} miles
                      </option>
                    )
                  )}
                </select>{" "}

                of {searchPlace.label}
              </p>
            ) : (
              <p>
                Browse verified, approved
                property listings.
              </p>
            )}
          </div>

          {/* ==================================
              SORT AND LISTING COUNT
          ================================== */}
          {!isLoading && !currentError && (
            <div className="listing-tools">
              <label htmlFor="sort-by" className="sort-label">
                Sort by
              </label>

              <select
                id="sort-by"
                className="sort-select"
                value={sortBy}
                onChange={(event) =>
                  setSortBy(event.target.value)
                }
              >
                {ALL_SORT_OPTIONS.map(
                  (option) => (
                    <option
                      key={option.value}
                      value={option.value}
                    >
                      {option.label}
                    </option>
                  )
                )}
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

        {/* ==================================
            LOADING STATE
        ================================== */}
        {isLoading ? (
          <div className="empty-results">
            <h3>
              Loading properties...
            </h3>

            <p>
              Finding stays for your next trip.
            </p>
          </div>

        ) : currentError ? (

          /* ==================================
              ERROR STATE
          ================================== */
          <div className="empty-results">
            <h3>
              Unable to load properties
            </h3>

            <p role="alert">
              {currentError}
            </p>

            <p>
              Please make sure the backend is
              running on port 5001.
            </p>
          </div>
        ) : filteredProperties.length === 0 ? (

          /* ==================================
              EMPTY STATE
          ================================== */
          <div className="empty-results">
            <h3>
              No properties found
            </h3>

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
            {/* ==================================
                PROPERTY RESULTS MAP
            ================================== */}
            <PropertyMap
              properties={sortedProperties}
              area={mapArea}
              onSearchArea={handleSearchArea}
              onSelect={(property) =>
                navigate(
                  `/properties/${property.id}`
                )
              }
            />

            {/* ==================================
                PROPERTY GRID
            ================================== */}
            <div className="property-grid">
              {sortedProperties.map(
                (property) => (
                  <PropertyCard
                    key={property.id}
                    property={property}
                  />
                )
              )}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
