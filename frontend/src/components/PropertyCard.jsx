import { Link } from "react-router-dom";
import { Star } from "lucide-react";

import WishlistButton from "./WishlistButton";
import BookedTodayBadge from "./BookedTodayBadge";
import { getCostRating } from "../utils/costRating";
import { formatLocation } from "../utils/address";

// ==========================================
// HELPER: FORMAT PRICE
// ==========================================
function formatPrice(price) {
  return Number(price || 0).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  });
}

// ==========================================
// HELPER: FORMAT AMENITIES
// ==========================================
function formatAmenities(amenities) {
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
// HELPER: FORMAT CUSTOMER RATING
// ==========================================
function getPropertyRating(property) {
  const reviewCount = Number(property.review_count) || 0;
  const averageRating = Number(property.average_rating);

  if (
    reviewCount <= 0 ||
    property.average_rating == null ||
    !Number.isFinite(averageRating)
  ) {
    return {
      hasReviews: false,
      average: null,
      count: 0,
    };
  }

  return {
    hasReviews: true,
    average: averageRating.toFixed(1),
    count: reviewCount,
  };
}

// ==========================================
// PROPERTY CARD
// ==========================================
export default function PropertyCard({ property }) {
  const amenities = formatAmenities(property.amenities);

  const maxGuests = Number(property.max_guests) || 1;
  const bedrooms = Number(property.bedrooms) || 1;

  const propertyUrl = `/properties/${property.id}`;
  const costRating = getCostRating(property.price_per_night);
  const rating = getPropertyRating(property);

  return (
    <article className="property-card">

      {/* SAVE TO WISHLIST */}
      <WishlistButton property={property} />

      {/* PROPERTY IMAGE */}
      <Link to={propertyUrl}>
        <div className="property-image-container">
          {property.image_url ? (
            <img
              src={property.image_url}
              alt={property.title}
              className="property-image"
              loading="lazy"
            />
          ) : (
            <div
              className="property-image"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "var(--surface-muted)",
                color: "var(--text-muted)",
                padding: "20px",
                textAlign: "center",
              }}
            >
              Property image coming soon
            </div>
          )}
        </div>
      </Link>

      {/* PROPERTY INFORMATION */}
      <div className="property-details">

        {/* PROPERTY NAME */}
        <div className="property-title-row">
          <h3 className="property-title">
            {property.title}
          </h3>
        </div>

        {/* CITY AND STATE - SECONDARY TEXT */}
        <p className="property-name">
          {formatLocation(property)}
        </p>

        {/* CUSTOMER REVIEWS AND STAR RATING */}
        <div
          className="property-review-rating"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            margin: "8px 0",
            fontSize: "14px",
          }}
        >
          {rating.hasReviews ? (
            <>
              <Star
                size={16}
                fill="#f5b301"
                color="#f5b301"
                aria-hidden="true"
              />

              <strong>
                {rating.average}
              </strong>

              <span style={{ color: "var(--text-muted)" }}>
                ({rating.count}{" "}
                {rating.count === 1
                  ? "review"
                  : "reviews"})
              </span>
            </>
          ) : (
            <span
              style={{
                color: "var(--text-muted)",
                fontSize: "13px",
              }}
            >
              New · No reviews yet
            </span>
          )}
        </div>

        {/* COST RATING */}
        {costRating && (
          <p className="cost-rating">
            <span
              className="cost-rating-symbols"
              aria-label={`${costRating.label} price`}
            >
              {costRating.symbols}
            </span>
            {" · "}
            {costRating.label}
          </p>
        )}

        {/* BOOKINGS MADE TODAY */}
        <BookedTodayBadge count={property.booked_today} />

        {/* DISTANCE FROM ADDRESS SEARCH */}
        {Number.isFinite(Number(property.distance_miles)) &&
          property.distance_miles != null && (
            <p className="property-distance">
              About {property.distance_miles} mi away
            </p>
          )}

        {/* GUESTS AND BEDROOMS */}
        <p className="property-info">
          {maxGuests}{" "}
          {maxGuests === 1 ? "guest" : "guests"}
          {" · "}
          {bedrooms}{" "}
          {bedrooms === 1 ? "bedroom" : "bedrooms"}
        </p>

        {/* AMENITIES */}
        {amenities.length > 0 && (
          <p className="property-amenities">
            {amenities.slice(0, 4).join(" · ")}
          </p>
        )}

        {/* PRICE AND BOOK BUTTON */}
        <div className="property-bottom">
          <p className="property-price">
            <strong>
              {formatPrice(property.price_per_night)}
            </strong>{" "}
            / night
          </p>

          <Link
            to={propertyUrl}
            className="book-button"
          >
            Book now
          </Link>
        </div>

      </div>
    </article>
  );
}
