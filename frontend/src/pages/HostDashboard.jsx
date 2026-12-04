import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  CalendarCheck,
  CircleCheck,
  Hourglass,
  House,
  ImageOff,
  MapPin,
  Pencil,
  Plus,
  SearchX,
  Trash2,
} from "lucide-react";

import {
  getMyHostProperties,
  deleteHostProperty,
} from "../services/hostProperties";

import { getHostBookings } from "../services/bookings";
import { formatLocation } from "../utils/address";
import { countryName } from "../utils/countries";
import { matchesSearch } from "../utils/search";
import HostSearchBar from "../components/HostSearchBar";

// ==========================================
// HELPER: FORMAT PRICE
// ==========================================
function formatPrice(price) {
  const amount = Number(price || 0);

  // "$95" for whole dollars, "$95.50" otherwise.
  return amount.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  });
}

const STATUS_TEXT = {
  approved: "Live",
  pending: "Pending review",
  rejected: "Hidden",
};

// ==========================================
// HOST DASHBOARD
// ==========================================
export default function HostDashboard({ user }) {
  const [listings, setListings] = useState([]);
  const [bookings, setBookings] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [deletingId, setDeletingId] = useState(null);

  // Text search over the host's listings.
  const [search, setSearch] = useState("");

  // ==========================================
  // LOAD HOST DATA FROM POSTGRESQL
  // ==========================================
  useEffect(() => {
    let active = true;

    async function loadHostData() {
      setLoading(true);
      setError("");

      try {
        const [propertiesData, bookingsData] =
          await Promise.all([
            getMyHostProperties(),
            getHostBookings(),
          ]);

        if (active) {
          setListings(propertiesData);
          setBookings(bookingsData);
        }
      } catch (err) {
        if (active) {
          setError(
            err.message || "Failed to load host dashboard."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadHostData();

    return () => {
      active = false;
    };
  }, [user?.id]);

  // ==========================================
  // DASHBOARD STATISTICS
  // ==========================================
  const approved = listings.filter(
    (listing) => listing.status === "approved"
  ).length;

  const pending = listings.filter(
    (listing) => listing.status === "pending"
  ).length;

  const totalBookings = bookings.length;

  const visibleListings = listings.filter((listing) =>
    matchesSearch(search, [
      listing.title,
      listing.city,
      listing.state,
      listing.zip_code,
      listing.country && countryName(listing.country),
      listing.status,
    ])
  );

  // ==========================================
  // DELETE HOST PROPERTY
  // ==========================================
  async function handleDelete(listingId) {
    if (deletingId !== null) return;

    const confirmed = window.confirm(
      "Are you sure you want to remove this listing?"
    );

    if (!confirmed) return;

    setError("");
    setMessage("");
    setDeletingId(listingId);

    try {
      await deleteHostProperty(listingId);

      // Remove listing only after backend confirms deletion
      setListings((previous) =>
        previous.filter(
          (listing) => String(listing.id) !== String(listingId)
        )
      );

      setMessage("Listing removed successfully.");
    } catch (err) {
      setError(
        err.message || "Failed to remove listing."
      );
    } finally {
      setDeletingId(null);
    }
  }

  // ==========================================
  // RENDER
  // ==========================================
  const stats = [
    { label: "Total listings", value: listings.length, icon: Building2, tone: "brand" },
    { label: "Live on Insane Stays", value: approved, icon: CircleCheck, tone: "green" },
    { label: "Pending approval", value: pending, icon: Hourglass, tone: "amber" },
    { label: "Total bookings", value: totalBookings, icon: CalendarCheck, tone: "blue" },
  ];

  return (
    <main className="host-page host-dashboard">

      {/* HEADER */}
      <div className="host-page-head">
        <h1>Welcome back, {user.name}!</h1>

        <Link to="/host/add-listing" className="host-primary-btn">
          <Plus size={18} aria-hidden="true" />
          Add listing
        </Link>
      </div>

      {/* ERROR MESSAGE */}
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}

      {/* SUCCESS MESSAGE */}
      {message && (
        <div className="booking-notice" role="status">
          <span>{message}</span>

          <button
            type="button"
            onClick={() => setMessage("")}
            aria-label="Dismiss message"
          >
            ×
          </button>
        </div>
      )}

      {/* STATISTICS */}
      <div className="host-kpis">
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className={`host-kpi host-tone-${tone}`}>
            <span className="host-kpi-icon" aria-hidden="true">
              <Icon size={20} />
            </span>
            <div>
              <p className="host-kpi-value">{loading ? "…" : value}</p>
              <p className="host-kpi-label">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* LISTINGS */}
      <section className="host-listings" aria-labelledby="host-listings-title">
        <div className="host-section-bar">
          <h2 id="host-listings-title">My listings</h2>
        </div>

        {loading ? (
          <div className="host-listing-grid" aria-busy="true">
            {[0, 1, 2].map((key) => (
              <div key={key} className="host-card host-card-skeleton" aria-hidden="true">
                <div className="host-card-media" />
                <div className="host-card-body">
                  <span />
                  <span />
                </div>
              </div>
            ))}
          </div>
        ) : listings.length === 0 && !error ? (
          <div className="host-empty-state">
            <span className="host-empty-icon" aria-hidden="true">
              <House size={28} />
            </span>
            <h3>You haven't added any listings yet</h3>
            <p>Add your first property to start hosting.</p>
            <Link to="/host/add-listing" className="host-primary-btn">
              <Plus size={18} aria-hidden="true" />
              Add your first listing
            </Link>
          </div>
        ) : listings.length > 0 ? (
          <>
            <HostSearchBar
              id="host-listing-search"
              label="Search your listings"
              value={search}
              onChange={setSearch}
              placeholder="Search your listings by name, city, state, or ZIP"
              resultText={
                search.trim()
                  ? `${visibleListings.length} of ${listings.length} listings`
                  : ""
              }
            />

            {visibleListings.length === 0 ? (
              <div className="host-empty-state">
                <span className="host-empty-icon" aria-hidden="true">
                  <SearchX size={28} />
                </span>
                <h3>No listings match "{search.trim()}"</h3>
                <p>Try a different name, city, or ZIP code.</p>
                <button
                  type="button"
                  className="host-secondary-btn"
                  onClick={() => setSearch("")}
                >
                  Clear search
                </button>
              </div>
            ) : (
              <div className="host-listing-grid">
                {visibleListings.map((listing) => {
                  const isLive = listing.status === "approved";
                  const guests = Number(listing.max_guests) || 1;

                  return (
                    <article className="host-card" key={listing.id}>
                      <div className="host-card-media">
                        {listing.image_url ? (
                          <img src={listing.image_url} alt={listing.title} />
                        ) : (
                          <div className="host-card-noimage">
                            <ImageOff size={28} aria-hidden="true" />
                            <span>No photo yet</span>
                          </div>
                        )}

                        <span className={`host-card-status is-${listing.status}`}>
                          {STATUS_TEXT[listing.status] || listing.status}
                        </span>
                      </div>

                      <div className="host-card-body">
                        <h3>
                          {isLive ? (
                            <Link to={`/properties/${listing.id}`}>
                              {listing.title}
                            </Link>
                          ) : (
                            listing.title
                          )}
                        </h3>

                        <p className="host-card-location">
                          <MapPin size={14} aria-hidden="true" />
                          {formatLocation(listing)}
                        </p>

                        <p className="host-card-meta">
                          <span>
                            <strong>{formatPrice(listing.price_per_night)}</strong> night
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {guests} {guests === 1 ? "guest" : "guests"}
                          </span>
                        </p>

                        <div className="host-card-actions">
                          <Link
                            to={`/host/edit-listing/${listing.id}`}
                            className="host-secondary-btn"
                          >
                            <Pencil size={15} aria-hidden="true" />
                            Edit
                          </Link>

                          <button
                            type="button"
                            className="host-danger-btn"
                            disabled={deletingId !== null}
                            onClick={() => handleDelete(listing.id)}
                          >
                            <Trash2 size={15} aria-hidden="true" />
                            {deletingId === listing.id ? "Removing…" : "Remove"}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        ) : null}
      </section>
    </main>
  );
}
