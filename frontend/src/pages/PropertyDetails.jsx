import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import confetti from "canvas-confetti";

// ==========================================
// AUTHENTICATION
// ==========================================
import {
  getCurrentUser,
  getAuthToken,
} from "../services/auth";

// ==========================================
// BACKEND SERVICES
// ==========================================
import {
  getBackendPropertyById,
  getPropertyAvailability,
} from "../services/backendProperties";
import { createBooking } from "../services/bookings";
import { getPropertyReviews } from "../services/reviews";
import { startConversation } from "../services/messages";

// ==========================================
// GOOGLE MAPS INTEGRATION
// ==========================================
import {
  getPropertyPosition,
  isGoogleMapsEnabled,
} from "../services/googleMaps";

import PropertyMap from "../components/PropertyMap";
import NearbyPlaces from "../components/NearbyPlaces";
import WeatherForStay from "../components/WeatherForStay";
import WishlistButton from "../components/WishlistButton";
import BookedTodayBadge from "../components/BookedTodayBadge";
import { formatLocation } from "../utils/address";
import {
  formatLongDate,
  formatStayRange,
  nightsLabel,
} from "../utils/stayDates";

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

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end)
  ) {
    return 0;
  }

  return (end - start) / 86400000;
}

// ==========================================
// HELPER: FORMAT PRICE
// ==========================================
function formatPrice(value) {
  return Number(value || 0).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
}

// ==========================================
// HELPER: FORMAT REVIEW DATE
// ==========================================
function formatReviewDate(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

// ==========================================
// HELPER: NORMALIZE AMENITIES
// ==========================================
function getAmenities(amenities) {
  if (Array.isArray(amenities)) {
    return amenities;
  }

  if (typeof amenities === "string") {
    return amenities
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  if (amenities && typeof amenities === "object") {
    return Object.entries(amenities)
      .filter(([, enabled]) => Boolean(enabled))
      .map(([name]) => name);
  }

  return [];
}

// ==========================================
// COMPONENT: RATING STARS
// ==========================================
function RatingStars({ rating, size = "20px" }) {
  const numericRating = Math.max(
    0,
    Math.min(5, Number(rating) || 0)
  );

  const filledStars = Math.round(numericRating);

  return (
    <span
      aria-label={`${numericRating} out of 5 stars`}
      title={`${numericRating} out of 5 stars`}
      style={{
        color: "#e3a128",
        fontSize: size,
        letterSpacing: "2px",
      }}
    >
      {"★".repeat(filledStars)}
      {"☆".repeat(5 - filledStars)}
    </span>
  );
}

// ==========================================
// HELPER: CELEBRATE SUCCESSFUL BOOKING
// ==========================================
// Confetti only appears when the backend
// successfully creates the reservation.
// ==========================================
function celebrateBooking() {
  const colors = [
    "#ff385c",
    "#ffd166",
    "#06d6a0",
    "#118ab2",
    "#a78bfa",
  ];

  const options = {
    colors,
    disableForReducedMotion: true,
  };

  // Left-side confetti burst.
  confetti({
    ...options,
    particleCount: 90,
    angle: 60,
    spread: 65,
    origin: { x: 0, y: 0.65 },
  });

  // Right-side confetti burst.
  confetti({
    ...options,
    particleCount: 90,
    angle: 120,
    spread: 65,
    origin: { x: 1, y: 0.65 },
  });

  // Center celebration.
  confetti({
    ...options,
    particleCount: 110,
    spread: 100,
    origin: { y: 0.55 },
  });
}

// ==========================================
// MAIN PROPERTY DETAILS COMPONENT
// ==========================================
export default function PropertyDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const user = getCurrentUser();

  // ==========================================
  // PROPERTY STATE
  // ==========================================
  const [property, setProperty] = useState(null);
  const [loading, setLoading] = useState(true);
  const [propertyError, setPropertyError] =
    useState("");

  // ==========================================
  // BOOKING STATE
  // ==========================================
  const [bookingLoading, setBookingLoading] =
    useState(false);

  // Confetti confirmation state.
  const [bookingSuccess, setBookingSuccess] =
    useState(false);

  // Track the redirect timer for cleanup.
  const redirectTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState(1);

  const [availability, setAvailability] =
    useState(null);

  const [error, setError] = useState("");

  // Live availability from the backend: whether the
  // chosen dates are free, booked ranges, and
  // recommended dates.
  const [schedule, setSchedule] = useState(null);
  const [scheduleLoading, setScheduleLoading] =
    useState(false);
  const [scheduleError, setScheduleError] = useState("");
  const [scheduleRefresh, setScheduleRefresh] = useState(0);

  // ==========================================
  // REVIEWS STATE
  // ==========================================
  const [reviews, setReviews] = useState([]);
  const [averageRating, setAverageRating] =
    useState(0);
  const [totalReviews, setTotalReviews] =
    useState(0);

  const [reviewsLoading, setReviewsLoading] =
    useState(true);

  const [reviewsError, setReviewsError] =
    useState("");

  // ==========================================
  // CUSTOMER-HOST MESSAGING STATE
  // ==========================================
  const [contactingHost, setContactingHost] =
    useState(false);

  const [contactError, setContactError] =
    useState("");

  // ==========================================
  // LOAD PROPERTY FROM POSTGRESQL
  // ==========================================
  useEffect(() => {
    let active = true;

    async function loadProperty() {
      setLoading(true);
      setProperty(null);
      setPropertyError("");

      setCheckIn("");
      setCheckOut("");
      setGuests(1);

      setAvailability(null);
      setError("");
      setContactError("");
      setBookingSuccess(false);

      try {
        const data = await getBackendPropertyById(id);

        if (active) {
          setProperty(data);
        }
      } catch (err) {
        if (active) {
          setPropertyError(
            err.message || "Failed to load property."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadProperty();

    return () => {
      active = false;
    };
  }, [id]);

  // ==========================================
  // LOAD PROPERTY REVIEWS
  // ==========================================
  useEffect(() => {
    let active = true;

    async function loadReviews() {
      setReviewsLoading(true);
      setReviewsError("");

      setReviews([]);
      setAverageRating(0);
      setTotalReviews(0);

      try {
        const data = await getPropertyReviews(id);

        if (!active) return;

        setReviews(
          Array.isArray(data.reviews)
            ? data.reviews
            : []
        );

        setAverageRating(
          Number(data.averageRating) || 0
        );

        setTotalReviews(
          Number(data.totalReviews) || 0
        );
      } catch (err) {
        if (active) {
          setReviewsError(
            err.message ||
              "Unable to load guest reviews."
          );
        }
      } finally {
        if (active) {
          setReviewsLoading(false);
        }
      }
    }

    loadReviews();

    return () => {
      active = false;
    };
  }, [id]);

  // ==========================================
  // CHECK AVAILABILITY AS DATES CHANGE
  // Waits briefly so typing a date doesn't send a
  // request per keystroke.
  // ==========================================
  const propertyLoaded = Boolean(property);

  useEffect(() => {
    if (!propertyLoaded) return undefined;

    let active = true;
    const queryKey = `${checkIn}|${checkOut}|${guests}`;

    const timer = setTimeout(async () => {
      setScheduleLoading(true);
      setScheduleError("");

      try {
        const data = await getPropertyAvailability(id, {
          checkIn,
          checkOut,
          guests,
        });

        if (active) setSchedule({ ...data, queryKey });
      } catch (err) {
        if (active) {
          setScheduleError(
            err.message || "Unable to check availability."
          );
        }
      } finally {
        if (active) setScheduleLoading(false);
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [id, propertyLoaded, checkIn, checkOut, guests, scheduleRefresh]);

  // ==========================================
  // CALCULATED BOOKING VALUES
  // ==========================================
  const today = getToday();

  const maxGuests = Math.max(
    1,
    Number(property?.max_guests) || 1
  );

  const price =
    Number(property?.price_per_night) || 0;

  const nights = calculateNights(
    checkIn,
    checkOut
  );

  const validNights =
    Number.isFinite(nights) &&
    nights >= 1 &&
    nights <= 14;

  const stayDatesValid =
    validNights && checkIn >= today;

  const total = validNights
    ? nights * price
    : 0;

  const amenities = getAmenities(
    property?.amenities
  );

  // Only trust a result for the dates on screen.
  const scheduleCurrent =
    schedule?.queryKey === `${checkIn}|${checkOut}|${guests}`;

  const stayCheck = scheduleCurrent ? schedule.check : null;
  const datesUnavailable = stayCheck?.available === false;

  const suggestions = scheduleCurrent
    ? schedule.suggestions || []
    : [];

  const bookedRanges = schedule?.bookedRanges || [];

  const firstCheckIn =
    schedule?.earliestCheckIn &&
    schedule.earliestCheckIn > today
      ? schedule.earliestCheckIn
      : today;

  const lastCheckOut = schedule?.availableTo || undefined;

  function applySuggestion(stay) {
    setCheckIn(stay.checkIn);
    setCheckOut(stay.checkOut);
    setAvailability(null);
    setError("");
  }

  // ==========================================
  // VALIDATE RESERVATION INPUT
  // ==========================================
  function validateBooking() {
    if (!property) {
      return "Property information is unavailable.";
    }

    if (!checkIn || !checkOut) {
      return "Please select both check-in and check-out dates.";
    }

    if (checkIn < today) {
      return "Check-in cannot be in the past.";
    }

    if (!validNights) {
      return "Bookings must be between 1 and 14 nights.";
    }

    const guestCount = Number(guests);

    if (
      !Number.isInteger(guestCount) ||
      guestCount < 1 ||
      guestCount > maxGuests
    ) {
      return `Please select between 1 and ${maxGuests} guests.`;
    }

    return null;
  }

  // ==========================================
  // VALIDATE BOOKING DATES
  // ==========================================
  function handleCheckAvailability() {
    setError("");

    const validationError = validateBooking();

    if (validationError) {
      setAvailability({
        available: false,
        message: validationError,
      });

      return;
    }

    // Re-check with the latest bookings.
    setAvailability(null);
    setScheduleRefresh((count) => count + 1);
  }

  // ==========================================
  // CREATE BOOKING WITH CONFETTI
  // ==========================================
  async function handleBooking(event) {
    event.preventDefault();

    setError("");
    setAvailability(null);

    // Prevent duplicate reservations.
    if (bookingLoading || bookingSuccess) {
      return;
    }

    const token = getAuthToken();

    if (!user || !token) {
      navigate("/login");
      return;
    }

    if (user.role !== "customer") {
      setError(
        "Only customers can make reservations."
      );
      return;
    }

    const validationError = validateBooking();

    if (validationError) {
      setError(validationError);
      return;
    }

    if (datesUnavailable) {
      setError(
        `${stayCheck.message} Pick one of the suggested dates below.`
      );
      return;
    }

    setBookingLoading(true);

    try {
      // Create the reservation in the backend.
      await createBooking({
        propertyId: property.id,
        checkIn,
        checkOut,
        guests: Number(guests),
      });

      // ======================================
      // BOOKING SUCCESSFUL
      // ======================================
      setBookingSuccess(true);

      // Play animation only after success.
      // Animation issues must not be treated
      // as reservation failures.
      try {
        celebrateBooking();
      } catch (animationError) {
        console.warn(
          "Booking confirmed, but confetti could not play:",
          animationError
        );
      }

      // Allow the customer to see the
      // celebration before redirecting.
      redirectTimerRef.current = window.setTimeout(
        () => {
          navigate("/my-bookings");
        },
        1800
      );
    } catch (err) {
      // ======================================
      // BOOKING FAILED
      // ======================================
      setError(
        err.message ||
          "Failed to create reservation."
      );

      // Someone may have just booked these dates:
      // refresh so new suggestions appear.
      setScheduleRefresh((count) => count + 1);

      setBookingLoading(false);
    }
  }

  // ==========================================
  // CONTACT PROPERTY HOST
  // ==========================================
  async function handleContactHost() {
    setContactError("");

    if (contactingHost || !property) {
      return;
    }

    const token = getAuthToken();

    if (!user || !token) {
      navigate("/login");
      return;
    }

    if (user.role !== "customer") {
      setContactError(
        "Only customers can contact property hosts."
      );
      return;
    }

    setContactingHost(true);

    try {
      const result = await startConversation(
        property.id,
        token
      );

      const conversationId =
        result.conversation?.id;

      if (!conversationId) {
        throw new Error(
          "Conversation opened, but no conversation ID was returned."
        );
      }

      navigate(
        `/messages?conversation=${encodeURIComponent(
          conversationId
        )}`
      );
    } catch (err) {
      setContactError(
        err.message ||
          "Unable to contact the host. Please try again."
      );
    } finally {
      setContactingHost(false);
    }
  }

  // ==========================================
  // LOADING STATE
  // ==========================================
  if (loading) {
    return (
      <main className="details-page">
        <h2>Loading property...</h2>

        <p>Retrieving property information.</p>
      </main>
    );
  }

  // ==========================================
  // PROPERTY NOT FOUND
  // ==========================================
  if (!property) {
    return (
      <main className="details-page">
        <h2>Property Not Available</h2>

        <p>
          {propertyError ||
            "This property does not exist or is not approved."}
        </p>

        <button
          type="button"
          className="primary-btn"
          onClick={() => navigate("/")}
        >
          Back to Home
        </button>
      </main>
    );
  }

  // ==========================================
  // RENDER PROPERTY DETAILS
  // ==========================================
  return (
    <main className="property-details-page">

      {/* ======================================
          BACK BUTTON
      ====================================== */}
      <button
        type="button"
        onClick={() => navigate("/")}
        className="back-button"
      >
        ← Back to Properties
      </button>

      {/* ======================================
          PROPERTY TITLE
      ====================================== */}
      <div className="property-title-bar">
        <h1>{property.title}</h1>

        <WishlistButton
          property={property}
          variant="inline"
        />
      </div>

      {/* PROPERTY LOCATION */}
      <p className="property-location">
        {formatLocation(property, {
          withZip: true,
        })}
      </p>

      {/* BOOKINGS MADE TODAY */}
      <BookedTodayBadge
        count={property.booked_today}
        className="booked-today--details"
      />

      {/* ======================================
          PROPERTY RATING SUMMARY
      ====================================== */}
      {!reviewsLoading &&
        !reviewsError &&
        totalReviews > 0 && (
          <div
            className="property-rating-summary"
            style={{
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "10px",
              marginBottom: "20px",
            }}
          >
            <RatingStars
              rating={averageRating}
            />

            <strong>
              {averageRating.toFixed(1)}
            </strong>

            <span>
              ({totalReviews}{" "}
              {totalReviews === 1
                ? "review"
                : "reviews"})
            </span>
          </div>
        )}

      <div className="property-details-layout">

        {/* ==================================
            PROPERTY INFORMATION
        ================================== */}
        <div className="property-details-content">

          {/* PROPERTY IMAGE */}
          {property.image_url ? (
            <img
              src={property.image_url}
              alt={property.title}
              className="property-details-image"
            />
          ) : (
            <div
              className="property-details-image"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                minHeight: "240px",
                background: "var(--surface-muted)",
                borderRadius: "12px",
                color: "var(--text-muted)",
              }}
            >
              Property image coming soon
            </div>
          )}

          {/* ==================================
              DESCRIPTION
          ================================== */}
          <h2>About This Property</h2>

          <p>
            {property.description ||
              `Enjoy your stay at ${property.title}, located in ${formatLocation(
                property
              )}.`}
          </p>

          {/* PROPERTY CAPACITY */}
          <div className="property-details-info">
            <p>
              <strong>Guests:</strong> Up to{" "}
              {maxGuests}
            </p>

            <p>
              <strong>Bedrooms:</strong>{" "}
              {property.bedrooms ?? 1}
            </p>
          </div>

          {/* ==================================
              AMENITIES
          ================================== */}
          <h2>Amenities</h2>

          {amenities.length > 0 ? (
            <div className="property-amenities">
              {amenities.map((amenity, index) => (
                <span
                  key={index}
                  className="amenity-tag"
                >
                  {String(amenity)}
                </span>
              ))}
            </div>
          ) : (
            <p>No amenities listed.</p>
          )}

          {/* ==================================
              GOOGLE MAPS INTEGRATION
          ================================== */}
          {isGoogleMapsEnabled() &&
            getPropertyPosition(property) && (
              <>
                <h2>Where You'll Be</h2>

                <PropertyMap
                  properties={[property]}
                  approximate
                  className="property-map property-map-small"
                />

                <p className="map-note">
                  The map shows the approximate
                  area.
                </p>
              </>
            )}

          {/* ==================================
              WEATHER FOR THE STAY
          ================================== */}
          {getPropertyPosition(property) && (
            <WeatherForStay
              propertyId={property.id}
              start={
                stayDatesValid ? checkIn : null
              }
              end={
                stayDatesValid ? checkOut : null
              }
            />
          )}

          {/* ==================================
              NEARBY PLACES
          ================================== */}
          <NearbyPlaces
            key={property.id}
            propertyId={property.id}
          />

          {/* ==================================
              GUEST REVIEWS AND RATINGS
          ================================== */}
          <section
            className="property-reviews-section"
            aria-labelledby="guest-reviews-title"
            style={{
              marginTop: "32px",
            }}
          >
            <h2 id="guest-reviews-title">
              Guest Reviews
            </h2>

            {reviewsLoading ? (
              <p role="status">
                Loading reviews...
              </p>
            ) : reviewsError ? (
              <p
                role="alert"
                className="error-message"
              >
                {reviewsError}
              </p>
            ) : totalReviews === 0 ? (
              <div
                className="empty-reviews"
                style={{
                  padding: "18px",
                  border: "1px solid var(--border)",
                  borderRadius: "12px",
                }}
              >
                <p>No reviews yet.</p>

                <p>
                  Be the first guest to review
                  this property after completing
                  a stay.
                </p>
              </div>
            ) : (
              <>
                {/* AVERAGE RATING */}
                <div
                  className="reviews-overview"
                  style={{
                    padding: "16px",
                    border: "1px solid var(--border)",
                    borderRadius: "12px",
                    marginBottom: "20px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "10px",
                    }}
                  >
                    <RatingStars
                      rating={averageRating}
                      size="26px"
                    />

                    <strong
                      style={{
                        fontSize: "24px",
                      }}
                    >
                      {averageRating.toFixed(1)}
                      {" "}/ 5
                    </strong>
                  </div>

                  <p>
                    Based on {totalReviews}{" "}
                    {totalReviews === 1
                      ? "guest review"
                      : "guest reviews"}
                  </p>
                </div>

                {/* INDIVIDUAL REVIEWS */}
                <div
                  className="reviews-list"
                  style={{
                    display: "grid",
                    gap: "16px",
                  }}
                >
                  {reviews.map((review) => (
                    <article
                      key={review.id}
                      className="guest-review-card"
                      style={{
                        border: "1px solid var(--border)",
                        borderRadius: "12px",
                        padding: "18px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent:
                            "space-between",
                          alignItems:
                            "flex-start",
                          flexWrap: "wrap",
                          gap: "10px",
                        }}
                      >
                        <div>
                          <strong>
                            {review.customer_name ||
                              "Guest"}
                          </strong>

                          <p
                            style={{
                              margin: "6px 0",
                            }}
                          >
                            <RatingStars
                              rating={
                                review.rating
                              }
                            />
                          </p>
                        </div>

                        <small>
                          {formatReviewDate(
                            review.created_at
                          )}
                        </small>
                      </div>

                      <p
                        style={{
                          marginTop: "12px",
                          whiteSpace: "pre-wrap",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {review.comment}
                      </p>

                      <small
                        style={{
                          color: "var(--text-muted)",
                        }}
                      >
                        Review from a completed
                        booking
                      </small>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>

        {/* ==================================
            BOOKING SECTION
        ================================== */}
        <div className="property-booking-section">
          <div className="property-booking-card">

            {/* PRICE PER NIGHT */}
            <h2>
              {formatPrice(price)}{" "}
              <span>/ night</span>
            </h2>

            <form onSubmit={handleBooking}>

              {/* ==================================
                  CHECK-IN AND CHECK-OUT
              ================================== */}
              <div className="booking-date-fields">
                <div>
                  <label htmlFor="checkIn">
                    Check-in
                  </label>

                  <input
                    id="checkIn"
                    type="date"
                    min={firstCheckIn}
                    max={lastCheckOut}
                    value={checkIn}
                    onChange={(event) => {
                      setCheckIn(
                        event.target.value
                      );
                      setAvailability(null);
                      setError("");
                    }}
                    disabled={bookingLoading}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="checkOut">
                    Check-out
                  </label>

                  <input
                    id="checkOut"
                    type="date"
                    min={checkIn || firstCheckIn}
                    max={lastCheckOut}
                    value={checkOut}
                    onChange={(event) => {
                      setCheckOut(
                        event.target.value
                      );
                      setAvailability(null);
                      setError("");
                    }}
                    disabled={bookingLoading}
                    required
                  />
                </div>
              </div>

              {/* ==================================
                  NUMBER OF GUESTS
              ================================== */}
              <div className="booking-guests-field">
                <label htmlFor="guests">
                  Guests
                </label>

                <select
                  id="guests"
                  value={guests}
                  onChange={(event) => {
                    setGuests(
                      Number(event.target.value)
                    );
                    setAvailability(null);
                    setError("");
                  }}
                  disabled={bookingLoading}
                >
                  {Array.from(
                    { length: maxGuests },
                    (_, index) => index + 1
                  ).map((number) => (
                    <option
                      key={number}
                      value={number}
                    >
                      {number}{" "}
                      {number === 1
                        ? "guest"
                        : "guests"}
                    </option>
                  ))}
                </select>
              </div>

              {/* ==================================
                  VALIDATE DATES
              ================================== */}
              <button
                type="button"
                onClick={handleCheckAvailability}
                className="check-availability-btn"
                disabled={bookingLoading}
              >
                {scheduleLoading
                  ? "Checking..."
                  : "Check Availability"}
              </button>

              {/* VALIDATION MESSAGE */}
              {availability && (
                <p
                  className={
                    availability.available === false
                      ? "availability-error"
                      : "availability-success"
                  }
                  role="status"
                >
                  {availability.message}
                </p>
              )}

              {/* ==================================
                  LIVE AVAILABILITY
              ================================== */}
              {stayCheck && (
                <p
                  className={
                    stayCheck.available
                      ? "availability-success"
                      : "availability-error"
                  }
                  role="status"
                  aria-live="polite"
                >
                  {stayCheck.available
                    ? `✓ Available: ${formatStayRange(checkIn, checkOut)} (${nightsLabel(stayCheck.nights)})`
                    : `✕ ${stayCheck.message}`}
                </p>
              )}

              {scheduleError && (
                <p className="availability-error" role="alert">
                  {scheduleError}
                </p>
              )}

              {/* ==================================
                  RECOMMENDED DATES
              ================================== */}
              {suggestions.length > 0 && (
                <div className="date-suggestions">
                  <p className="date-suggestions-title">
                    {datesUnavailable
                      ? "Try these dates instead"
                      : checkIn
                        ? "Open dates near your check-in"
                        : "Next available dates"}
                  </p>

                  <div className="date-suggestion-list">
                    {suggestions.map((stay) => (
                      <button
                        key={stay.checkIn}
                        type="button"
                        className="date-suggestion"
                        onClick={() => applySuggestion(stay)}
                        disabled={bookingLoading}
                      >
                        <strong>
                          {formatStayRange(stay.checkIn, stay.checkOut)}
                        </strong>
                        <span>{nightsLabel(stay.nights)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {scheduleCurrent &&
                datesUnavailable &&
                suggestions.length === 0 &&
                ["booked", "outside_window", "past", "too_long"].includes(stayCheck.code) && (
                  <p className="booking-note">
                    No open dates of this length in the next
                    6 months. Try a shorter stay.
                  </p>
                )}

              {/* BOOKED DATES AND HOST WINDOW */}
              {schedule && (bookedRanges.length > 0 || schedule.availableFrom || schedule.availableTo) && (
                <div className="booked-dates">
                  {(schedule.availableFrom || schedule.availableTo) && (
                    <p>
                      <strong>Host accepts stays:</strong>{" "}
                      {schedule.availableFrom
                        ? formatLongDate(schedule.availableFrom)
                        : "now"}{" "}
                      –{" "}
                      {schedule.availableTo
                        ? formatLongDate(schedule.availableTo)
                        : "open-ended"}
                    </p>
                  )}

                  {bookedRanges.length > 0 && (
                    <>
                      <p>
                        <strong>Already booked:</strong>
                      </p>
                      <ul>
                        {bookedRanges.slice(0, 4).map((range) => (
                          <li key={range.checkIn}>
                            {formatStayRange(range.checkIn, range.checkOut)}
                          </li>
                        ))}
                        {bookedRanges.length > 4 && (
                          <li>+{bookedRanges.length - 4} more</li>
                        )}
                      </ul>
                    </>
                  )}
                </div>
              )}

              {/* ==================================
                  BOOKING SUCCESS MESSAGE
              ================================== */}
              {bookingSuccess && (
                <div
                  role="status"
                  aria-live="polite"
                  style={{
                    padding: "18px",
                    marginTop: "16px",
                    marginBottom: "16px",
                    borderRadius: "12px",
                    backgroundColor: "var(--success-bg)",
                    border: "1px solid var(--success-border)",
                    color: "var(--success-text)",
                    textAlign: "center",
                  }}
                >
                  <h3
                    style={{
                      margin: "0 0 8px",
                    }}
                  >
                    🎉 Booking Confirmed!
                  </h3>

                  <p style={{ margin: 0 }}>
                    Your reservation was
                    successful. Opening My
                    Bookings...
                  </p>
                </div>
              )}

              {/* BOOKING ERROR */}
              {error && (
                <p
                  className="availability-error"
                  role="alert"
                >
                  {error}
                </p>
              )}

              {/* ==================================
                  PRICE BREAKDOWN
              ================================== */}
              {validNights && (
                <div className="booking-price-summary">
                  <p>
                    {formatPrice(price)} ×{" "}
                    {nights}{" "}
                    {nights === 1
                      ? "night"
                      : "nights"}
                  </p>

                  <h3>
                    Total: {formatPrice(total)}
                  </h3>
                </div>
              )}

              {/* ==================================
                  RESERVE BUTTON
              ================================== */}
              <button
                type="submit"
                className="book-now-btn"
                disabled={bookingLoading || datesUnavailable}
              >
                {bookingSuccess
                  ? "Booking Confirmed!"
                  : bookingLoading
                  ? "Processing reservation..."
                  : "Reserve Now"}
              </button>

              <p className="booking-note">
                Maximum stay: 14 nights.
              </p>

              <p className="booking-note">
                Availability and final price are
                confirmed by the backend.
              </p>
            </form>

            {/* ==================================
                CONTACT HOST BUTTON
            ================================== */}
            {(!user || user.role === "customer") && (
              <div
                className="contact-host-section"
                style={{
                  marginTop: "20px",
                  paddingTop: "18px",
                  borderTop: "1px solid var(--border)",
                }}
              >
                <button
                  type="button"
                  onClick={handleContactHost}
                  disabled={contactingHost}
                  className="outline-btn"
                  style={{
                    width: "100%",
                    padding: "12px 16px",
                    fontSize: "15px",
                    fontWeight: 600,
                    cursor: contactingHost
                      ? "wait"
                      : "pointer",
                  }}
                >
                  {contactingHost
                    ? "Opening conversation..."
                    : "✉ Contact Host"}
                </button>

                <p
                  style={{
                    marginTop: "10px",
                    fontSize: "13px",
                    color: "var(--text-muted)",
                    textAlign: "center",
                  }}
                >
                  Have a question? Message the
                  host before booking.
                </p>

                {contactError && (
                  <p
                    role="alert"
                    className="error-message"
                    style={{
                      marginTop: "12px",
                    }}
                  >
                    {contactError}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
