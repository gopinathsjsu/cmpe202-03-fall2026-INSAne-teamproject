import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, X } from "lucide-react";

import AddressAutocomplete from "../components/AddressAutocomplete";
import {
  listingMatchesLocation,
  placeSearchText,
} from "../utils/locationSearch";
import PropertyCard from "../components/PropertyCard";
import PropertyMap from "../components/PropertyMap";
import HeroSlideshow from "../components/HeroSlideshow";

import { filterByName } from "../utils/filterByName";
import {
  SORT_OPTIONS,
  sortProperties,
} from "../utils/sortProperties";
import { getBackendProperties } from "../services/backendProperties";

// ==========================================
// CONFIGURATION
// ==========================================
const RADIUS_OPTIONS_MILES = [5, 10, 25, 50, 100];
const DEFAULT_RADIUS_MILES = 25;

const HIGHEST_RATED_SORT = "highest-rated";

// Preserve existing sorting options and
// add Highest Rated only if not already present.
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
// HELPER: SORT BY HIGHEST CUSTOMER RATING
// ==========================================
function sortByHighestRating(properties) {
  return [...properties].sort((a, b) => {
    const aCount = Number(a.review_count) || 0;
    const bCount = Number(b.review_count) || 0;

    const aRating =
      aCount > 0 &&
      a.average_rating != null &&
      Number.isFinite(Number(a.average_rating))
        ? Number(a.average_rating)
        : -1;

    const bRating =
      bCount > 0 &&
      b.average_rating != null &&
      Number.isFinite(Number(b.average_rating))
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
// HELPER: PROPERTY WITHIN MAP BOUNDS
// ==========================================
// Handles normal bounds and bounds crossing
// the international date line.
function propertyIsInBounds(property, bounds) {
  if (!bounds) return true;

  if (
    property.latitude == null ||
    property.longitude == null
  ) {
    return false;
  }

  const latitude = Number(property.latitude);
  const longitude = Number(property.longitude);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return false;
  }

  const matchesLatitude =
    latitude >= bounds.south &&
    latitude <= bounds.north;

  const matchesLongitude =
    bounds.west <= bounds.east
      ? longitude >= bounds.west &&
        longitude <= bounds.east
      : longitude >= bounds.west ||
        longitude <= bounds.east;

  return matchesLatitude && matchesLongitude;
}

// ==========================================
// HOMEPAGE
// ==========================================
export default function Home() {
  const navigate = useNavigate();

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

  const [appliedFilters, setAppliedFilters] =
    useState(null);

  const [sortBy, setSortBy] = useState("default");
  const [error, setError] = useState("");

  // Results sit below the photo slideshow, so the page
  // scrolls down to them after a search.
  const resultsRef = useRef(null);

  // ==========================================
  // SEARCH BY PROPERTY NAME
  // ==========================================
  const [nameQuery, setNameQuery] = useState("");

  const nameSearching =
    nameQuery.trim().length > 0;

  // ==========================================
  // GOOGLE ADDRESS SEARCH
  // ==========================================
  const [selectedPlace, setSelectedPlace] =
    useState(null);

  const [radiusMiles, setRadiusMiles] = useState(
    DEFAULT_RADIUS_MILES
  );

  const [nearbyProperties, setNearbyProperties] =
    useState([]);

  const [nearbyLoading, setNearbyLoading] =
    useState(false);

  const [nearbyError, setNearbyError] = useState("");

  const searchPlace = appliedFilters?.place || null;

  // ==========================================
  // SEARCH THIS MAP AREA
  // ==========================================
  const [areaBounds, setAreaBounds] = useState(null);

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
            err.message ||
              "Failed to load properties."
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
  }, [
    searchLatitude,
    searchLongitude,
    radiusMiles,
  ]);

  // ==========================================
  // HANDLE LOCATION INPUT
  // ==========================================
  function handleLocationChange(event) {
    setLocation(event.target.value);

    // Editing the address clears the
    // selected Google Maps suggestion.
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
  // CLEAR MAP AREA SEARCH
  // ==========================================
  function clearAreaSearch() {
    setAreaBounds(null);
  }

  // ==========================================
  // SEARCH THIS AREA
  // ==========================================
  // PropertyMap calls this function when
  // the customer clicks "Search this area".
  //
  // We save the selected map boundaries and
  // filter our approved properties locally.
  function handleSearchArea(bounds) {
    if (!bounds) return;

    const values = [
      bounds.north,
      bounds.south,
      bounds.east,
      bounds.west,
    ];

    if (!values.every(Number.isFinite)) {
      return;
    }

    setAreaBounds(bounds);

    // A map-area search replaces other
    // location and name search results.
    setAppliedFilters(null);
    setSelectedPlace(null);
    setNameQuery("");
    setLocation("");
    setError("");
  }

  // ==========================================
  // HANDLE MAIN SEARCH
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
    // VALIDATE GUEST COUNT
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

    // Main search replaces name and area search.
    clearAreaSearch();
    setNameQuery("");

    // ======================================
    // APPLY SEARCH FILTERS
    // ======================================
    setAppliedFilters({
      location: selectedPlace
        ? ""
        : location.trim().toLowerCase(),

      place: selectedPlace,
      checkIn,
      checkOut,
      guests: guestCount,
    });

    // Show the results (they are below the fold).
    const reduceMotion = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    resultsRef.current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  }

  // ==========================================
  // RESET ALL SEARCH FILTERS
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

    setNameQuery("");
    clearAreaSearch();
  }

  // ==========================================
  // HANDLE PROPERTY NAME SEARCH
  // ==========================================
  function handleNameSearch(event) {
    const value = event.target.value;

    setNameQuery(value);

    // Name search takes priority over
    // address and map-area searches.
    if (value.trim()) {
      setAreaBounds(null);
    }
  }

  function clearNameSearch() {
    setNameQuery("");
  }

  // ==========================================
  // CHOOSE PROPERTY DATA SOURCE
  // ==========================================
  // Name search uses all approved properties.
  // Map area search filters the same set.
  // A picked Google place uses nearby results (by map
  // distance) plus listings whose city and state match,
  // so listings without map coordinates still show up.
  const placeMatches = (() => {
    if (!searchPlace) return [];

    const placeText = placeSearchText(searchPlace.label);
    const byId = new Map(
      nearbyProperties.map((property) => [String(property.id), property])
    );

    for (const property of properties) {
      if (listingMatchesLocation(property, placeText)) {
        byId.set(String(property.id), byId.get(String(property.id)) || property);
      }
    }

    return [...byId.values()];
  })();

  const sourceProperties = nameSearching
    ? properties
    : areaBounds
    ? properties.filter((property) =>
        propertyIsInBounds(property, areaBounds)
      )
    : searchPlace
    ? placeMatches
    : properties;

  // ==========================================
  // LOADING AND ERROR STATES
  // ==========================================
  const isLoading =
    loading ||
    (!nameSearching &&
      !areaBounds &&
      Boolean(searchPlace) &&
      nearbyLoading);

  const currentError =
    loadError ||
    (!nameSearching &&
    !areaBounds &&
    searchPlace
      ? nearbyError
      : "");

  // ==========================================
  // FILTER BY LOCATION AND GUEST COUNT
  // ==========================================
  const filteredProperties = sourceProperties.filter(
    (property) => {
      // Name search takes priority over
      // the main search filters.
      if (nameSearching) {
        return true;
      }

      if (!appliedFilters) {
        return true;
      }

      // Word-by-word match: "Cape May, NJ, USA" finds
      // Cape May listings saved as "NJ" or "New Jersey".
      const matchesLocation = listingMatchesLocation(
        property,
        appliedFilters.location
      );

      const matchesGuests =
        Number(property.max_guests) >=
        appliedFilters.guests;

      // Dates are validated by the search form.
      // PostgreSQL handles booking conflicts
      // when a customer makes a reservation.
      return matchesLocation && matchesGuests;
    }
  );

  // ==========================================
  // FILTER BY PROPERTY NAME
  // ==========================================
  const namedProperties = nameSearching
    ? filterByName(
        filteredProperties,
        nameQuery
      )
    : filteredProperties;

  // ==========================================
  // SORT PROPERTIES
  // ==========================================
  // Preserve existing sorting functionality.
  // Highest Rated uses review statistics.
  const sortedProperties =
    sortBy === HIGHEST_RATED_SORT
      ? sortByHighestRating(namedProperties)
      : sortProperties(namedProperties, sortBy);

  // ==========================================
  // MAP SEARCH AREA
  // ==========================================
  // Keep the map positioned on the user's
  // selected area until another search begins.
  const mapArea = areaBounds;

  // ==========================================
  // RENDER HOMEPAGE
  // ==========================================
  return (
    <main className="rental-home">

      {/* ======================================
          HERO SECTION
      ====================================== */}
      <section className="hero-section has-slideshow">

        {/* Rotating photos behind the headline and search */}
        <HeroSlideshow />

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
            MAIN SEARCH BAR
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
                  setCheckIn(
                    event.target.value
                  )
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
                  setCheckOut(
                    event.target.value
                  )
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
                  setGuests(
                    event.target.value
                  )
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

          {/* CLEAR MAIN SEARCH */}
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
      <section className="listings-section" ref={resultsRef}>

        <div className="listings-heading">
          <div>
            <h2>
              {nameSearching
                ? "Stays matching your search"
                : areaBounds
                ? "Stays in this map area"
                : appliedFilters
                ? "Search Results"
                : "Explore Amazing Stays"}
            </h2>

            {/* NEARBY ADDRESS SEARCH */}
            {searchPlace && !nameSearching && !areaBounds ? (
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
            ) : areaBounds ? (
              <p>
                Showing approved listings within
                the selected map area.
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

              <label
                htmlFor="sort-by"
                className="sort-label"
              >
                Sort by
              </label>

              <select
                id="sort-by"
                className="sort-select"
                value={sortBy}
                onChange={(event) =>
                  setSortBy(
                    event.target.value
                  )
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
            SEARCH PROPERTIES BY NAME
        ================================== */}
        <div
          className="property-name-search"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            margin: "16px 0",
            maxWidth: "440px",
          }}
        >
          <Search
            size={18}
            aria-hidden="true"
          />

          <input
            id="propertyNameSearch"
            type="search"
            value={nameQuery}
            onChange={handleNameSearch}
            placeholder="Search by property name..."
            aria-label="Search properties by name"
            style={{
              flex: 1,
              minWidth: 0,
              padding: "10px",
              border: "1px solid var(--border-strong)",
              borderRadius: "8px",
            }}
          />

          {nameQuery && (
            <button
              type="button"
              onClick={clearNameSearch}
              aria-label="Clear property name search"
              title="Clear name search"
            >
              <X
                size={18}
                aria-hidden="true"
              />
            </button>
          )}
        </div>

        {/* CLEAR MAP AREA SEARCH */}
        {areaBounds && (
          <button
            type="button"
            className="reset-button"
            onClick={clearAreaSearch}
          >
            Clear Map Area Search
          </button>
        )}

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

        ) : namedProperties.length === 0 ? (

          /* ==================================
              EMPTY STATE
          ================================== */
          <div className="empty-results">
            <h3>
              No properties found
            </h3>

            <p>
              {nameSearching
                ? "Try a different property name."
                : areaBounds
                ? "Move the map and try searching another area."
                : searchPlace
                ? "Try a larger distance, another address, or adjust your guest count."
                : appliedFilters
                ? "Try another location or adjust your guest count."
                : "No approved properties are available yet."}
            </p>

            {(appliedFilters || areaBounds || nameSearching) && (
              <button
                type="button"
                className="primary-btn"
                onClick={resetSearch}
              >
                Clear Search
              </button>
            )}

            {/* Keep the map visible when an
                area search returns no results. */}
            {areaBounds && (
              <PropertyMap
                properties={[]}
                area={mapArea}
                onSearchArea={handleSearchArea}
                onSelect={(property) =>
                  navigate(
                    `/properties/${property.id}`
                  )
                }
              />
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
