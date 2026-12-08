import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import confetti from "canvas-confetti";
import {
  AirVent,
  Bath,
  Bike,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  CookingPot,
  DoorOpen,
  Dumbbell,
  Flame,
  Laptop,
  LayoutGrid,
  MessageCircle,
  Mountain,
  PawPrint,
  Share,
  Star,
  Trees,
  Tv,
  WashingMachine,
  Waves,
  Wifi,
  X,
} from "lucide-react";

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
import GuestReviewPrompt from "../components/GuestReviewPrompt";
import { formatLocation } from "../utils/address";
import { getListingPhotos } from "../utils/photos";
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
  const amount = Number(value || 0);

  // "$69" for whole dollars, "$69.50" otherwise.
  return amount.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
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
// HELPER: FORMAT "15:00:00" AS "3:00 PM"
// ==========================================
function formatTimeOfDay(value) {
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value || ""));

  if (!match) return "";

  const hours = Number(match[1]);
  const suffix = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 || 12;

  return `${hour12}:${match[2]} ${suffix}`;
}

// ==========================================
// HELPER: PICK AN ICON FOR AN AMENITY
// ==========================================
const AMENITY_ICONS = [
  [/wi-?fi|internet/i, Wifi],
  [/kitchen|grill|dining/i, CookingPot],
  [/parking|garage|ev charger/i, Car],
  [/pool|beach|ocean|lake|water|kayak|canoe|snorkel/i, Waves],
  [/air condition/i, AirVent],
  [/washer|dryer|laundry/i, WashingMachine],
  [/tv|arcade|game/i, Tv],
  [/fire|heating|wood stove/i, Flame],
  [/workspace|desk/i, Laptop],
  [/pet/i, PawPrint],
  [/hot tub|bath|shower/i, Bath],
  [/coffee|breakfast/i, Coffee],
  [/gym/i, Dumbbell],
  [/bike|bicycle/i, Bike],
  [/mountain|hiking|ski|desert/i, Mountain],
  [/garden|forest|backyard|meadow|countryside|patio|deck|porch/i, Trees],
];

function getAmenityIcon(amenity) {
  const name = String(amenity);
  const match = AMENITY_ICONS.find(([pattern]) =>
    pattern.test(name)
  );

  return match ? match[1] : Check;
}

// ==========================================
// COMPONENT: LAUREL (GUEST FAVORITE BADGE)
// ==========================================
function Laurel({ flip = false }) {
  return (
    <svg
      viewBox="0 0 20 36"
      width="20"
      height="36"
      aria-hidden="true"
      className="pd-laurel"
      style={flip ? { transform: "scaleX(-1)" } : undefined}
    >
      <path
        d="M15 34 C 6 29, 3 17, 9 3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {[
        [7.5, 28, -50],
        [5, 21, -25],
        [4.8, 14, 0],
        [6.5, 8, 20],
        [11.5, 30.5, 40],
        [9.5, 23.5, 55],
        [9, 16, 70],
      ].map(([cx, cy, angle]) => (
        <ellipse
          key={`${cx}-${cy}`}
          cx={cx}
          cy={cy}
          rx="1.9"
          ry="3.6"
          fill="currentColor"
          transform={`rotate(${angle} ${cx} ${cy})`}
        />
      ))}
    </svg>
  );
}

// ==========================================
// COMPONENT: PHOTO GRID
// One large photo plus four smaller tiles.
// Listings with fewer than five photos fill
// the spare tiles with close-ups of their
// photos. Any tile opens the photo viewer.
// ==========================================
const DETAIL_CROPS = [
  "20% 25%",
  "80% 25%",
  "25% 80%",
  "80% 80%",
];

function PhotoGrid({ photos, title, onOpen }) {
  if (photos.length === 0) {
    return (
      <div className="pd-photo-grid is-empty">
        <span>Photos coming soon</span>
      </div>
    );
  }

  const tiles = DETAIL_CROPS.map((position, slot) => {
    const index = slot + 1;

    if (index < photos.length) {
      return { index, url: photos[index], crop: null };
    }

    // Not enough photos: zoom into one we have.
    return {
      index: slot % photos.length,
      url: photos[slot % photos.length],
      crop: position,
    };
  });

  return (
    <div className="pd-photo-grid">
      <button
        type="button"
        className="pd-photo-cell pd-photo-main"
        onClick={() => onOpen(0)}
        aria-label={`Open photo 1 of ${photos.length}`}
      >
        <img src={photos[0]} alt={title} className="pd-photo" />
      </button>

      {tiles.map(({ index, url, crop }, slot) => (
        <button
          type="button"
          key={slot}
          className={`pd-photo-cell pd-photo-detail${crop ? " is-crop" : ""}`}
          onClick={() => onOpen(index)}
          tabIndex={crop ? -1 : undefined}
          aria-hidden={crop ? "true" : undefined}
          aria-label={crop ? undefined : `Open photo ${index + 1} of ${photos.length}`}
        >
          <img
            src={url}
            alt=""
            className="pd-photo"
            style={
              crop
                ? { objectPosition: crop, transformOrigin: crop }
                : undefined
            }
          />
        </button>
      ))}

      {photos.length > 1 && (
        <button
          type="button"
          className="pd-show-all"
          onClick={() => onOpen(0)}
        >
          <LayoutGrid size={16} aria-hidden="true" />
          Show all {photos.length} photos
        </button>
      )}
    </div>
  );
}

// ==========================================
// COMPONENT: PHOTO VIEWER
// Full-screen photos with arrow keys and Esc.
// ==========================================
function PhotoViewer({ photos, title, index, onChange, onClose }) {
  const closeRef = useRef(null);
  const count = photos.length;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement;

    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, []);

  useEffect(() => {
    function handleKey(event) {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") onChange((index + 1) % count);
      if (event.key === "ArrowLeft") onChange((index - 1 + count) % count);
    }

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [index, count, onChange, onClose]);

  return (
    <div
      className="pd-viewer"
      role="dialog"
      aria-modal="true"
      aria-label={`Photos of ${title}`}
    >
      <div className="pd-viewer-bar">
        <button
          ref={closeRef}
          type="button"
          className="pd-viewer-close"
          onClick={onClose}
          aria-label="Close photos"
        >
          <X size={20} aria-hidden="true" />
        </button>

        <span className="pd-viewer-count" aria-live="polite">
          {index + 1} / {count}
        </span>
      </div>

      <div className="pd-viewer-stage">
        {count > 1 && (
          <button
            type="button"
            className="pd-viewer-nav"
            onClick={() => onChange((index - 1 + count) % count)}
            aria-label="Previous photo"
          >
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
        )}

        <img
          src={photos[index]}
          alt={`${title}, photo ${index + 1} of ${count}`}
          className="pd-viewer-photo"
        />

        {count > 1 && (
          <button
            type="button"
            className="pd-viewer-nav"
            onClick={() => onChange((index + 1) % count)}
            aria-label="Next photo"
          >
            <ChevronRight size={22} aria-hidden="true" />
          </button>
        )}
      </div>

      {count > 1 && (
        <div className="pd-viewer-strip">
          {photos.map((url, i) => (
            <button
              type="button"
              key={url}
              className={i === index ? "is-active" : ""}
              onClick={() => onChange(i)}
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === index ? "true" : undefined}
            >
              <img src={url} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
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

  // Index of the photo open in the viewer.
  const [viewerIndex, setViewerIndex] = useState(null);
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

  // Bumped after the guest posts a review, to reload the list.
  const [reviewsRefresh, setReviewsRefresh] = useState(0);

  // ==========================================
  // CUSTOMER-HOST MESSAGING STATE
  // ==========================================
  const [contactingHost, setContactingHost] =
    useState(false);

  const [contactError, setContactError] =
    useState("");

  // "Link copied" feedback for the Share button.
  const [shareStatus, setShareStatus] = useState("");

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
  }, [id, reviewsRefresh]);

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
  // SHARE LISTING
  // ==========================================
  async function handleShare() {
    const url = window.location.href;

    try {
      if (navigator.share) {
        await navigator.share({ title: property?.title, url });
        return;
      }

      await navigator.clipboard.writeText(url);
      setShareStatus("Link copied");
    } catch (err) {
      if (err?.name === "AbortError") return;
      setShareStatus("Couldn't copy link");
    }

    window.setTimeout(() => setShareStatus(""), 2000);
  }

  // ==========================================
  // LOADING STATE
  // ==========================================
  const photos = getListingPhotos(property);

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
  // DISPLAY VALUES
  // ==========================================
  const location = formatLocation(property);
  const bookedToday = Number(property.booked_today) || 0;
  const bedrooms = Number(property.bedrooms) || 1;
  const isGuestFavorite =
    totalReviews > 0 && averageRating >= 4.8;
  const ratingLabel = Number.isInteger(averageRating)
    ? averageRating.toFixed(1)
    : String(Number(averageRating.toFixed(2)));
  const reviewsLabel = `${totalReviews} ${
    totalReviews === 1 ? "review" : "reviews"
  }`;
  const checkInTime = formatTimeOfDay(property.check_in_time);
  const checkOutTime = formatTimeOfDay(property.check_out_time);
  const hasMap =
    isGoogleMapsEnabled() && getPropertyPosition(property);

  // ==========================================
  // RENDER PROPERTY DETAILS
  // ==========================================
  return (
    <main className="property-details-page">

      {/* ======================================
          TITLE ROW: NAME + SHARE / SAVE
      ====================================== */}
      <header className="pd-title-row">
        <h1>{property.title}</h1>

        <div className="pd-title-actions">
          <button
            type="button"
            className="pd-text-btn"
            onClick={handleShare}
          >
            <Share size={16} aria-hidden="true" />
            <span>{shareStatus || "Share"}</span>
          </button>

          <WishlistButton
            property={property}
            variant="inline"
          />
        </div>
      </header>

      {/* ======================================
          PHOTO GRID
      ====================================== */}
      <PhotoGrid
        photos={photos}
        title={property.title}
        onOpen={setViewerIndex}
      />

      {viewerIndex !== null && photos.length > 0 && (
        <PhotoViewer
          photos={photos}
          title={property.title}
          index={viewerIndex}
          onChange={setViewerIndex}
          onClose={() => setViewerIndex(null)}
        />
      )}

      <div className="property-details-layout">

        {/* ==================================
            PROPERTY INFORMATION
        ================================== */}
        <div className="property-details-content">

          {/* SUMMARY */}
          <section className="pd-summary">
            <h2>Entire place in {location}</h2>

            <p className="pd-summary-facts">
              {maxGuests}{" "}
              {maxGuests === 1 ? "guest" : "guests"}
              {" · "}
              {bedrooms}{" "}
              {bedrooms === 1 ? "bedroom" : "bedrooms"}
              {amenities.length > 0 && (
                <>
                  {" · "}
                  {amenities.length}{" "}
                  {amenities.length === 1
                    ? "amenity"
                    : "amenities"}
                </>
              )}
            </p>

            {!reviewsLoading && !reviewsError && (
              isGuestFavorite ? (
                <a
                  href="#guest-reviews-title"
                  className="pd-favorite-box"
                >
                  <div className="pd-favorite-badge">
                    <Laurel />
                    <span>
                      Guest
                      <br />
                      favorite
                    </span>
                    <Laurel flip />
                  </div>

                  <p className="pd-favorite-text">
                    One of the most loved homes on
                    Insane Stays, according to guests
                  </p>

                  <div className="pd-favorite-stat">
                    <strong>{ratingLabel}</strong>
                    <RatingStars
                      rating={averageRating}
                      size="11px"
                    />
                  </div>

                  <div className="pd-favorite-stat">
                    <strong>{totalReviews}</strong>
                    <span>
                      {totalReviews === 1
                        ? "Review"
                        : "Reviews"}
                    </span>
                  </div>
                </a>
              ) : (
                <p className="pd-rating-line">
                  <Star
                    size={15}
                    fill="currentColor"
                    aria-hidden="true"
                  />
                  {totalReviews > 0 ? (
                    <>
                      <strong>{ratingLabel}</strong>
                      <span aria-hidden="true">·</span>
                      <a href="#guest-reviews-title">
                        {reviewsLabel}
                      </a>
                    </>
                  ) : (
                    <strong>New</strong>
                  )}
                </p>
              )
            )}
          </section>

          {/* STAY HIGHLIGHTS */}
          {(checkInTime || checkOutTime) && (
            <section className="pd-section pd-highlights">
              {checkInTime && (
                <div className="pd-highlight">
                  <DoorOpen size={24} aria-hidden="true" />
                  <div>
                    <strong>Check-in after {checkInTime}</strong>
                    <p>Arrive any time after check-in opens.</p>
                  </div>
                </div>
              )}

              {checkOutTime && (
                <div className="pd-highlight">
                  <Clock size={24} aria-hidden="true" />
                  <div>
                    <strong>Checkout before {checkOutTime}</strong>
                    <p>Stays can be booked for up to 14 nights.</p>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* DESCRIPTION */}
          <section className="pd-section">
            <h2>About this place</h2>

            <p className="pd-description">
              {property.description ||
                `Enjoy your stay at ${property.title}, located in ${location}.`}
            </p>
          </section>

          {/* AMENITIES */}
          <section className="pd-section">
            <h2>What this place offers</h2>

            {amenities.length > 0 ? (
              <ul className="pd-amenities">
                {amenities.map((amenity, index) => {
                  const Icon = getAmenityIcon(amenity);

                  return (
                    <li key={`${amenity}-${index}`}>
                      <Icon size={24} aria-hidden="true" />
                      <span>{String(amenity)}</span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="pd-muted">No amenities listed.</p>
            )}
          </section>
        </div>

        {/* ==================================
            BOOKING SECTION
        ================================== */}
        <aside className="property-booking-section">
          {bookedToday > 0 && (
            <div className="pd-callout">
              <Flame size={26} aria-hidden="true" />
              <p>
                <strong>Popular stay!</strong> Booked{" "}
                {bookedToday}{" "}
                {bookedToday === 1 ? "time" : "times"} today
              </p>
            </div>
          )}

          <div className="property-booking-card">

            {/* PRICE */}
            <p className="pd-price">
              {validNights ? (
                <>
                  <strong className="pd-price-total">
                    {formatPrice(total)}
                  </strong>{" "}
                  for {nights}{" "}
                  {nights === 1 ? "night" : "nights"}
                </>
              ) : (
                <>
                  <strong>{formatPrice(price)}</strong> night
                </>
              )}
            </p>

            <form onSubmit={handleBooking}>

              {/* DATES + GUESTS */}
              <div className="pd-booking-box">
                <div className="pd-booking-dates">
                  <label
                    className="pd-booking-cell"
                    htmlFor="checkIn"
                  >
                    <span>Check-in</span>
                    <input
                      id="checkIn"
                      type="date"
                      min={firstCheckIn}
                      max={lastCheckOut}
                      value={checkIn}
                      onChange={(event) => {
                        setCheckIn(event.target.value);
                        setAvailability(null);
                        setError("");
                      }}
                      disabled={bookingLoading}
                      required
                    />
                  </label>

                  <label
                    className="pd-booking-cell"
                    htmlFor="checkOut"
                  >
                    <span>Checkout</span>
                    <input
                      id="checkOut"
                      type="date"
                      min={checkIn || firstCheckIn}
                      max={lastCheckOut}
                      value={checkOut}
                      onChange={(event) => {
                        setCheckOut(event.target.value);
                        setAvailability(null);
                        setError("");
                      }}
                      disabled={bookingLoading}
                      required
                    />
                  </label>
                </div>

                <label
                  className="pd-booking-cell"
                  htmlFor="guests"
                >
                  <span>Guests</span>
                  <select
                    id="guests"
                    value={guests}
                    onChange={(event) => {
                      setGuests(Number(event.target.value));
                      setAvailability(null);
                      setError("");
                    }}
                    disabled={bookingLoading}
                  >
                    {Array.from(
                      { length: maxGuests },
                      (_, index) => index + 1
                    ).map((number) => (
                      <option key={number} value={number}>
                        {number}{" "}
                        {number === 1 ? "guest" : "guests"}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* LIVE AVAILABILITY FOR THE CHOSEN DATES */}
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

              {/* RECOMMENDED DATES */}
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

              {/* RESERVE */}
              <button
                type="submit"
                className="book-now-btn"
                disabled={bookingLoading || datesUnavailable}
              >
                {bookingSuccess
                  ? "Booking confirmed!"
                  : bookingLoading
                  ? "Processing reservation..."
                  : "Reserve"}
              </button>

              <p className="pd-not-charged">
                You won't be charged yet
              </p>

              <button
                type="button"
                onClick={handleCheckAvailability}
                className="pd-check-dates"
                disabled={bookingLoading}
              >
                {scheduleLoading ? "Checking..." : "Check availability"}
              </button>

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

              {bookingSuccess && (
                <div
                  className="pd-booking-success"
                  role="status"
                  aria-live="polite"
                >
                  <strong>🎉 Booking confirmed!</strong>
                  <p>
                    Your reservation was successful.
                    Opening My Bookings...
                  </p>
                </div>
              )}

              {error && (
                <p className="availability-error" role="alert">
                  {error}
                </p>
              )}

              {/* PRICE BREAKDOWN */}
              {validNights && (
                <div className="booking-price-summary">
                  <div className="booking-price-row">
                    <span>
                      {formatPrice(price)} × {nights}{" "}
                      {nights === 1 ? "night" : "nights"}
                    </span>
                    <span>{formatPrice(total)}</span>
                  </div>

                  <div className="booking-price-row is-total">
                    <span>Total</span>
                    <span>{formatPrice(total)}</span>
                  </div>
                </div>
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
            </form>
          </div>

          {/* CONTACT HOST */}
          {(!user || user.role === "customer") && (
            <div className="contact-host-section">
              <button
                type="button"
                onClick={handleContactHost}
                disabled={contactingHost}
                className="pd-text-btn"
              >
                <MessageCircle size={16} aria-hidden="true" />
                <span>
                  {contactingHost
                    ? "Opening conversation..."
                    : "Message the host"}
                </span>
              </button>

              {contactError && (
                <p role="alert" className="error-message">
                  {contactError}
                </p>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* ======================================
          GUEST REVIEWS
      ====================================== */}
      <section
        className="pd-wide-section"
        aria-labelledby="guest-reviews-title"
      >
        <h2 id="guest-reviews-title" className="pd-reviews-heading">
          <Star size={20} fill="currentColor" aria-hidden="true" />
          {totalReviews > 0
            ? `${ratingLabel} · ${reviewsLabel}`
            : "No reviews yet"}
        </h2>

        {/* Guests who booked here can review it. */}
        <GuestReviewPrompt
          propertyId={property.id}
          user={user}
          token={getAuthToken()}
          onReviewed={() => setReviewsRefresh((value) => value + 1)}
        />

        {reviewsLoading ? (
          <p role="status" className="pd-muted">
            Loading reviews...
          </p>
        ) : reviewsError ? (
          <p role="alert" className="error-message">
            {reviewsError}
          </p>
        ) : totalReviews === 0 ? (
          <p className="pd-muted">
            Be the first guest to review this place.
          </p>
        ) : (
          <div className="reviews-list">
            {reviews.map((review) => {
              const name = review.customer_name || "Guest";

              return (
                <article
                  key={review.id}
                  className="guest-review-card"
                >
                  <div className="guest-review-author">
                    <span
                      className="guest-review-avatar"
                      aria-hidden="true"
                    >
                      {name.charAt(0).toUpperCase()}
                    </span>
                    <strong>{name}</strong>
                  </div>

                  <p className="guest-review-meta">
                    <RatingStars
                      rating={review.rating}
                      size="11px"
                    />
                    <span aria-hidden="true">·</span>
                    <span>
                      {formatReviewDate(review.created_at)}
                    </span>
                  </p>

                  <p className="guest-review-comment">
                    {review.comment}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ======================================
          WHERE YOU'LL BE
      ====================================== */}
      {hasMap && (
        <section className="pd-wide-section">
          <h2>Where you'll be</h2>
          <p className="pd-map-location">{location}</p>

          <PropertyMap
            properties={[property]}
            approximate
            className="property-map property-map-small"
          />

          <p className="pd-muted pd-map-note">
            The map shows the approximate area.
          </p>
        </section>
      )}

      {/* WEATHER + NEARBY */}
      {getPropertyPosition(property) && (
        <section className="pd-wide-section">
          <WeatherForStay
            propertyId={property.id}
            start={stayDatesValid ? checkIn : null}
            end={stayDatesValid ? checkOut : null}
          />
        </section>
      )}

      <section className="pd-wide-section pd-nearby">
        <NearbyPlaces
          key={property.id}
          propertyId={property.id}
        />
      </section>
    </main>
  );
}
