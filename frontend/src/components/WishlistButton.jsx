import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Heart } from "lucide-react";

import { getAuthToken, getCurrentUser } from "../services/auth";
import { toggleWishlist, useWishlist } from "../services/wishlist";

// ==========================================
// WISHLIST HEART BUTTON
// variant "overlay": round button over a photo.
// variant "inline": heart + "Save" text, for page headers.
//
// Customers can save. Logged-out visitors are sent to
// log in. Hosts and admins don't see the button.
// ==========================================
export default function WishlistButton({ property, variant = "overlay" }) {
  const navigate = useNavigate();

  const user = getCurrentUser();
  const isCustomer = user?.role === "customer";
  const token = isCustomer ? getAuthToken() : null;

  const { isSaved } = useWishlist(token);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (user && !isCustomer) return null;

  const saved = isSaved(property.id);
  const label = saved
    ? `Remove ${property.title} from wishlist`
    : `Save ${property.title} to wishlist`;

  async function handleClick(event) {
    // The button may sit inside a clickable card.
    event.preventDefault();
    event.stopPropagation();

    if (!user) {
      navigate("/login");
      return;
    }

    if (busy) return;

    setBusy(true);
    setError("");

    try {
      await toggleWishlist(property, token);
    } catch (toggleError) {
      setError(toggleError.message || "Could not update wishlist.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      className={`wishlist-btn wishlist-btn--${variant}${
        saved ? " is-saved" : ""
      }`}
      onClick={handleClick}
      aria-pressed={saved}
      aria-label={label}
      title={error || (saved ? "Saved to wishlist" : "Save to wishlist")}
    >
      <Heart
        size={variant === "overlay" ? 18 : 16}
        aria-hidden="true"
        fill={saved ? "currentColor" : "none"}
      />

      {variant === "inline" && <span>{saved ? "Saved" : "Save"}</span>}
    </button>
  );
}
