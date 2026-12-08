import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Ban,
  Building2,
  CalendarCheck,
  CircleDollarSign,
  Hourglass,
  House,
  Moon,
} from "lucide-react";

import {
  DailyBookingsChart,
  StatTile,
  ZipTable,
} from "../components/AnalyticsCharts";
import { getHostAnalytics } from "../services/hostProperties";
import { formatLocation } from "../utils/address";
import { PERIODS, formatPrice, plural } from "../utils/analytics";

const STATUS_TEXT = {
  approved: "Live",
  pending: "Pending review",
  rejected: "Hidden",
};

// ==========================================
// RESULTS FOR EACH OF THE HOST'S LISTINGS
// ==========================================
const LISTING_PREVIEW_ROWS = 8;

function ListingsTable({ listings, periodDays }) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? listings : listings.slice(0, LISTING_PREVIEW_ROWS);
  const maxBookings = Math.max(1, ...listings.map((l) => l.bookings));

  return (
    <div className="admin-card admin-zip-card">
      <div className="admin-card-head">
        <h3>
          <Building2 size={18} aria-hidden="true" />
          My listings
        </h3>
        <span>Last {periodDays} days · {plural(listings.length, "listing")}</span>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <caption className="visually-hidden">
            Bookings and revenue for each of my listings, last {periodDays} days
          </caption>
          <thead>
            <tr>
              <th scope="col">Listing</th>
              <th scope="col">Location</th>
              <th scope="col">Status</th>
              <th scope="col">Bookings</th>
              <th scope="col" className="num">Nights</th>
              <th scope="col" className="num">Cancelled</th>
              <th scope="col" className="num">Revenue</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((listing) => (
              <tr key={listing.id}>
                <td>
                  <Link to={`/host/edit-listing/${listing.id}`}>
                    <strong>{listing.title}</strong>
                  </Link>
                </td>
                <td className="admin-muted-cell">
                  {formatLocation(listing, { withZip: true })}
                </td>
                <td>
                  <span className={`admin-badge admin-badge-${listing.status}`}>
                    {STATUS_TEXT[listing.status] || listing.status}
                  </span>
                </td>
                <td>
                  <div className="admin-inline-bar">
                    {listing.bookings > 0 && (
                      <span
                        style={{ width: `${(listing.bookings / maxBookings) * 100}%` }}
                        aria-hidden="true"
                      />
                    )}
                    <em>{listing.bookings}</em>
                  </div>
                </td>
                <td className="num">{listing.nights_booked}</td>
                <td className="num">{listing.cancellations}</td>
                <td className="num">{formatPrice(listing.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {listings.length > LISTING_PREVIEW_ROWS && (
        <button
          type="button"
          className="admin-show-more"
          onClick={() => setShowAll((value) => !value)}
          aria-expanded={showAll}
        >
          {showAll ? "Show fewer" : `Show all ${listings.length} listings`}
        </button>
      )}
    </div>
  );
}

// ==========================================
// HOST ANALYTICS PAGE
// ==========================================
export default function HostAnalytics() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    getHostAnalytics(days)
      .then((result) => {
        if (active) {
          setData(result);
          setError("");
        }
      })
      .catch((err) => active && setError(err.message || "Failed to load analytics."));

    return () => {
      active = false;
    };
  }, [days]);

  const loading = !data || data.periodDays !== days;
  const s = data?.summary;

  return (
    <main className="admin-dashboard host-analytics">
      <div className="admin-page-head">
        <div>
          <h1>Analytics</h1>
        </div>
      </div>

      <section aria-labelledby="host-analytics-heading">
        <div className="admin-section-head">
          <h2 id="host-analytics-heading">Your results</h2>

          <div className="admin-segmented" role="group" aria-label="Period">
            {PERIODS.map((period) => (
              <button
                key={period}
                type="button"
                className={period === days ? "active" : ""}
                aria-pressed={period === days}
                onClick={() => {
                  setError("");
                  setDays(period);
                }}
              >
                {period} days
              </button>
            ))}
          </div>
        </div>

        {error && <p className="error-message" role="alert">{error}</p>}

        {!error && loading && <p className="admin-loading">Loading analytics…</p>}

        {!error && !loading && s.total_listings === 0 && (
          <p className="admin-empty">
            You have no listings yet.{" "}
            <Link to="/host/add-listing">Add your first listing</Link> to see analytics here.
          </p>
        )}

        {!error && !loading && s.total_listings > 0 && (
          <>
            <div className="admin-stats admin-stats-wide">
              <StatTile icon={CalendarCheck} tone="brand" label="Bookings" value={s.confirmed_bookings} note={`last ${days} days`} />
              <StatTile icon={CircleDollarSign} tone="green" label="Revenue" value={formatPrice(s.revenue)} note={`last ${days} days`} />
              <StatTile icon={Moon} tone="violet" label="Nights booked" value={s.nights_booked} note={`last ${days} days`} />
              <StatTile icon={Ban} tone="teal" label="Cancellations" value={s.cancelled_bookings} note={`last ${days} days`} />
              <StatTile icon={House} tone="blue" label="Live rentals" value={s.approved_listings} note={`${s.new_listings} new this period`} />
              <StatTile icon={Hourglass} tone="amber" label="Pending review" value={s.pending_listings} note={`${s.rejected_listings} hidden`} />
            </div>

            <DailyBookingsChart daily={data.daily} />

            <ListingsTable listings={data.listings} periodDays={days} />

            <ZipTable rows={data.byZip} periodDays={days} />
          </>
        )}
      </section>
    </main>
  );
}
