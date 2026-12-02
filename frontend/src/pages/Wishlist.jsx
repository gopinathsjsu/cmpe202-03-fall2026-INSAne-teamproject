import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Heart } from "lucide-react";

import PropertyCard from "../components/PropertyCard";
import { getAuthToken } from "../services/auth";
import { loadWishlist, useWishlist } from "../services/wishlist";

// ==========================================
// WISHLIST PAGE (CUSTOMERS)
// Properties the customer saved with the heart button.
// Un-hearting a card removes it from this page.
// ==========================================
export default function Wishlist() {
  const token = getAuthToken();
  const { status, properties, error } = useWishlist(token);

  // Refresh when the page opens, in case it changed
  // in another tab.
  useEffect(() => {
    loadWishlist(token, { force: true }).catch(() => {});
  }, [token]);

  const loading = status === "loading" && properties.length === 0;

  return (
    <main className="wishlist-page">
      <div className="wishlist-header">
        <h1>Wishlist</h1>

        {properties.length > 0 && (
          <span className="wishlist-count">
            {properties.length}{" "}
            {properties.length === 1 ? "saved stay" : "saved stays"}
          </span>
        )}
      </div>

      {loading && <p className="wishlist-count">Loading your wishlist...</p>}

      {status === "error" && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}

      {!loading && status !== "error" && properties.length === 0 && (
        <div className="wishlist-empty">
          <Heart size={36} aria-hidden="true" />
          <h2>No saved stays yet</h2>
          <p>
            Tap the heart on any property to save it here
            for later.
          </p>
          <Link to="/" className="primary-btn">
            Explore stays
          </Link>
        </div>
      )}

      {properties.length > 0 && (
        <div className="property-grid">
          {properties.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      )}
    </main>
  );
}
