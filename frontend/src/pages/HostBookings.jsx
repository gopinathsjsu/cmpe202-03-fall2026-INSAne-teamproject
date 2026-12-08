import { useEffect, useState } from "react";
import {
  Building2,
  CalendarDays,
  CircleCheck,
  CircleDollarSign,
  CircleX,
  ImageOff,
  SearchX,
} from "lucide-react";

import { getHostBookings, cancelHostBooking } from "../services/bookings";
import { getMyHostProperties } from "../services/hostProperties";
import { canHostCancel } from "../utils/hostBookings";
import { matchesSearch } from "../utils/search";
import { formatStayRange, nightsLabel } from "../utils/stayDates";
import HostSearchBar from "../components/HostSearchBar";

// ==========================================
// FORMAT DATE
// ==========================================
function formatDate(value) {
  if (!value) return "";

  return String(value).slice(0, 10);
}

// ==========================================
// FORMAT CURRENCY
// ==========================================
function formatCurrency(value) {
  return Number(value || 0).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
}

// ==========================================
// CALCULATE NUMBER OF NIGHTS
// ==========================================
function calculateNights(checkIn, checkOut) {
  const start = new Date(
    `${formatDate(checkIn)}T00:00:00Z`
  );

  const end = new Date(
    `${formatDate(checkOut)}T00:00:00Z`
  );

  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime())
  ) {
    return 0;
  }

  return Math.round(
    (end.getTime() - start.getTime()) / 86400000
  );
}

// ==========================================
// GET TODAY IN LOCAL TIME
// ==========================================
function getToday() {
  const date = new Date();

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

// ==========================================
// DETERMINE DISPLAY STATUS
// ==========================================
function getBookingStatus(booking) {
  if (booking.status === "cancelled") {
    return "cancelled";
  }

  const today = getToday();

  if (booking.check_out <= today) {
    return "completed";
  }

  if (booking.check_in > today) {
    return "upcoming";
  }

  return "ongoing";
}

const STATUS_FILTERS = [
  { value: "all", label: "All" },
  { value: "upcoming", label: "Upcoming" },
  { value: "ongoing", label: "Ongoing" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const STATUS_LABELS = {
  upcoming: "Upcoming",
  ongoing: "Checked in",
  completed: "Completed",
  cancelled: "Cancelled",
};

// ==========================================
// HOST BOOKINGS PAGE
// ==========================================
export default function HostBookings({ user }) {
  const [hostListings, setHostListings] = useState([]);
  const [hostBookings, setHostBookings] = useState([]);

  const [selectedStatus, setSelectedStatus] =
    useState("all");

  const [selectedProperty, setSelectedProperty] =
    useState("all");

  // Text search: property, guest name/email, or reservation ID.
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [cancellingId, setCancellingId] = useState(null);

  // ==========================================
  // CANCEL A RESERVATION
  // ==========================================
  async function handleCancelReservation(booking) {
    if (cancellingId !== null) return;

    if (!canHostCancel(booking, getToday())) {
      setMessage("This reservation can no longer be cancelled.");
      return;
    }

    const confirmed = window.confirm(
      `Cancel ${booking.customerName}'s reservation for ${booking.propertyTitle}? The guest will see it as cancelled and the dates will open up again.`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");
    setCancellingId(booking.id);

    try {
      await cancelHostBooking(booking.id);

      setHostBookings((previous) =>
        previous.map((item) =>
          String(item.id) === String(booking.id)
            ? { ...item, status: "cancelled" }
            : item
        )
      );

      setMessage("The reservation has been cancelled.");
    } catch (err) {
      setError(err.message || "Failed to cancel the reservation.");
    } finally {
      setCancellingId(null);
    }
  }

  // ==========================================
  // FETCH BOOKINGS AND PROPERTIES
  // ==========================================
  useEffect(() => {
    let active = true;

    async function loadHostBookings() {
      setLoading(true);
      setError("");

      try {
        const [bookingsData, propertiesData] =
          await Promise.all([
            getHostBookings(),
            getMyHostProperties(),
          ]);

        if (!active) return;

        setHostBookings(
          [...bookingsData].sort((a, b) =>
            String(b.check_in).localeCompare(
              String(a.check_in)
            )
          )
        );

        setHostListings(propertiesData);
      } catch (err) {
        if (active) {
          setError(
            err.message ||
              "Failed to load host reservations."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    if (user?.role === "host") {
      loadHostBookings();
    } else {
      setError("Only hosts can view reservations.");
      setLoading(false);
    }

    return () => {
      active = false;
    };
  }, [user?.id, user?.role]);

  // ==========================================
  // NORMALIZE BACKEND DATA
  // ==========================================
  const bookings = hostBookings.map((booking) => ({
    ...booking,

    propertyId: String(booking.property_id),
    propertyTitle: booking.property_title,

    checkIn: formatDate(booking.check_in),
    checkOut: formatDate(booking.check_out),

    total: Number(booking.total_price || 0),

    customerName:
      booking.customer_name || "Guest",

    customerEmail:
      booking.customer_email || "",

    nights: calculateNights(
      booking.check_in,
      booking.check_out
    ),
  }));

  // ==========================================
  // FILTER RESERVATIONS
  // ==========================================
  const filteredBookings = bookings.filter(
    (booking) => {
      const matchesStatus =
        selectedStatus === "all" ||
        getBookingStatus(booking) === selectedStatus;

      const matchesProperty =
        selectedProperty === "all" ||
        booking.propertyId === selectedProperty;

      const matchesText = matchesSearch(search, [
        booking.propertyTitle,
        booking.customerName,
        booking.customerEmail,
        booking.id,
      ]);

      return matchesStatus && matchesProperty && matchesText;
    }
  );

  // ==========================================
  // STATISTICS
  // ==========================================
  const confirmedBookings = bookings.filter(
    (booking) => booking.status === "confirmed"
  );

  const cancelledBookings = bookings.filter(
    (booking) => booking.status === "cancelled"
  );

  const totalRevenue = confirmedBookings.reduce(
    (sum, booking) => sum + booking.total,
    0
  );

  // ==========================================
  // STATUS COUNTS FOR THE FILTER CHIPS
  // (respect the property filter and search)
  // ==========================================
  const statusCounts = bookings.reduce(
    (counts, booking) => {
      const inProperty =
        selectedProperty === "all" ||
        booking.propertyId === selectedProperty;

      const inSearch = matchesSearch(search, [
        booking.propertyTitle,
        booking.customerName,
        booking.customerEmail,
        booking.id,
      ]);

      if (inProperty && inSearch) {
        counts.all += 1;
        counts[getBookingStatus(booking)] += 1;
      }

      return counts;
    },
    { all: 0, upcoming: 0, ongoing: 0, completed: 0, cancelled: 0 }
  );

  const imageByProperty = Object.fromEntries(
    hostListings.map((listing) => [
      String(listing.id),
      listing.image_url,
    ])
  );

  const filtersActive =
    search.trim() ||
    selectedStatus !== "all" ||
    selectedProperty !== "all";

  function clearFilters() {
    setSearch("");
    setSelectedStatus("all");
    setSelectedProperty("all");
  }

  const stats = [
    { label: "Total reservations", value: bookings.length, icon: CalendarDays, tone: "brand" },
    { label: "Confirmed", value: confirmedBookings.length, icon: CircleCheck, tone: "green" },
    { label: "Cancelled", value: cancelledBookings.length, icon: CircleX, tone: "slate" },
    { label: "Confirmed booking value", value: formatCurrency(Math.round(totalRevenue)).replace(/\.00$/, ""), icon: CircleDollarSign, tone: "blue" },
  ];

  // ==========================================
  // RENDER
  // ==========================================
  return (
    <main className="host-page host-bookings-page">

      <div className="host-page-head">
        <h1>Reservations</h1>
      </div>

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

      {/* ERROR */}
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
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

      {/* SEARCH + PROPERTY FILTER */}
      <div className="host-toolbar">
        <HostSearchBar
          id="host-booking-search"
          label="Search reservations"
          value={search}
          onChange={setSearch}
          placeholder="Search by property, guest name, email, or reservation ID"
          disabled={loading}
        />

        <label className="host-select" htmlFor="booking-property">
          <span className="visually-hidden">Property</span>
          <Building2 size={16} aria-hidden="true" />
          <select
            id="booking-property"
            value={selectedProperty}
            onChange={(event) => setSelectedProperty(event.target.value)}
            disabled={loading}
          >
            <option value="all">All properties</option>
            {hostListings.map((listing) => (
              <option key={listing.id} value={String(listing.id)}>
                {listing.title}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* STATUS CHIPS */}
      <div className="host-chips" role="group" aria-label="Booking status">
        {STATUS_FILTERS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            className={`host-chip${selectedStatus === value ? " is-active" : ""}`}
            aria-pressed={selectedStatus === value}
            onClick={() => setSelectedStatus(value)}
            disabled={loading}
          >
            {label}
            <span className="host-chip-count">
              {loading ? "–" : statusCounts[value]}
            </span>
          </button>
        ))}

        {!loading && filtersActive && (
          <button
            type="button"
            className="host-chip-clear"
            onClick={clearFilters}
          >
            Clear all
          </button>
        )}
      </div>

      {/* LIST */}
      {loading ? (
        <div className="host-booking-list" aria-busy="true">
          {[0, 1, 2].map((key) => (
            <div key={key} className="host-booking-row host-card-skeleton" aria-hidden="true">
              <div className="host-booking-thumb" />
              <div className="host-card-body">
                <span />
                <span />
              </div>
            </div>
          ))}
        </div>
      ) : error && bookings.length === 0 ? (
        <div className="host-empty-state">
          <span className="host-empty-icon" aria-hidden="true">
            <CircleX size={28} />
          </span>
          <h3>Unable to load reservations</h3>
          <p>Check the error above and try again.</p>
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="host-empty-state">
          <span className="host-empty-icon" aria-hidden="true">
            {filtersActive ? <SearchX size={28} /> : <CalendarDays size={28} />}
          </span>
          <h3>No reservations found</h3>
          <p>
            {search.trim()
              ? `No reservations match "${search.trim()}".`
              : filtersActive
                ? "No reservations match your selected filters."
                : "Reservations will appear here when guests book your listings."}
          </p>

          {filtersActive && (
            <button
              type="button"
              className="host-secondary-btn"
              onClick={clearFilters}
            >
              Clear search and filters
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="host-result-count" role="status">
            {filteredBookings.length === bookings.length
              ? `${bookings.length} reservations`
              : `${filteredBookings.length} of ${bookings.length} reservations`}
          </p>

          <ul className="host-booking-list">
            {filteredBookings.map((booking) => {
              const displayStatus = getBookingStatus(booking);
              const image = imageByProperty[booking.propertyId];
              const sameYear =
                booking.checkIn.slice(0, 4) === booking.checkOut.slice(0, 4);

              return (
                <li
                  className={`host-booking-row is-${displayStatus}`}
                  key={booking.id}
                >
                  <div className="host-booking-thumb">
                    {image ? (
                      <img src={image} alt="" />
                    ) : (
                      <ImageOff size={22} aria-hidden="true" />
                    )}
                  </div>

                  <div className="host-booking-main">
                    <div className="host-booking-title">
                      <h3>{booking.propertyTitle}</h3>
                      <span className={`host-booking-badge is-${displayStatus}`}>
                        {STATUS_LABELS[displayStatus]}
                      </span>
                    </div>

                    <p className="host-booking-dates">
                      <CalendarDays size={15} aria-hidden="true" />
                      {formatStayRange(booking.checkIn, booking.checkOut)}
                      {sameYear ? `, ${booking.checkIn.slice(0, 4)}` : ""}
                      <span aria-hidden="true">·</span>
                      {nightsLabel(booking.nights)}
                      <span aria-hidden="true">·</span>
                      {booking.guests} {Number(booking.guests) === 1 ? "guest" : "guests"}
                    </p>

                    <div className="host-booking-guest">
                      <span className="host-guest-avatar" aria-hidden="true">
                        {booking.customerName.charAt(0).toUpperCase()}
                      </span>
                      <span>
                        <strong>{booking.customerName}</strong>
                        {booking.customerEmail && (
                          <a href={`mailto:${booking.customerEmail}`}>
                            {booking.customerEmail}
                          </a>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="host-booking-side">
                    <strong>{formatCurrency(booking.total)}</strong>
                    <span>Reservation #{booking.id}</span>

                    {canHostCancel(booking, getToday()) && (
                      <button
                        type="button"
                        className="host-danger-btn host-booking-cancel"
                        onClick={() => handleCancelReservation(booking)}
                        disabled={cancellingId !== null}
                      >
                        {cancellingId === booking.id
                          ? "Cancelling…"
                          : "Cancel reservation"}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </main>
  );
}
