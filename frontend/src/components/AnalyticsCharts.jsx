import { useMemo, useState } from "react";
import { MapPin } from "lucide-react";

import { formatDay, formatPrice, plural } from "../utils/analytics";

// Shared pieces of the admin and host analytics dashboards:
// the KPI tile, bookings-per-day chart, and the
// rentals-and-bookings-by-ZIP table.

// ==========================================
// KPI TILE
// ==========================================
export function StatTile({ label, value, note, icon: Icon, tone = "brand" }) {
  return (
    <div className={`admin-stat-card admin-tone-${tone}`}>
      <div className="admin-stat-top">
        <h3>{label}</h3>
        {Icon && (
          <span className="admin-stat-icon" aria-hidden="true">
            <Icon size={18} />
          </span>
        )}
      </div>
      <p className="admin-stat-value">{value}</p>
      {note && <p className="admin-stat-note">{note}</p>}
    </div>
  );
}

// ==========================================
// BOOKINGS PER DAY (single-series column chart)
// ==========================================
export function DailyBookingsChart({ daily }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...daily.map((d) => d.bookings));
  const total = daily.reduce((sum, d) => sum + d.bookings, 0);
  const labelEvery = Math.ceil(daily.length / 6);

  return (
    <figure className="admin-chart">
      <figcaption>
        <strong>Bookings per day</strong>
        <span>{total} confirmed in this period</span>
      </figcaption>

      <div className="admin-chart-plot" onMouseLeave={() => setHover(null)}>
        <div className="admin-chart-gridline" style={{ bottom: "100%" }}>
          <span>{max}</span>
        </div>
        <div className="admin-chart-gridline" style={{ bottom: "50%" }}>
          <span>{max % 2 === 0 ? max / 2 : ""}</span>
        </div>

        <div className="admin-chart-columns">
          {daily.map((d, i) => (
            <div
              key={d.day}
              className="admin-chart-slot"
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              tabIndex={0}
              aria-label={`${formatDay(d.day)}: ${plural(d.bookings, "booking")}, ${plural(d.cancellations, "cancellation")}`}
            >
              <div
                className="admin-chart-bar"
                style={{ height: `${(d.bookings / max) * 100}%` }}
              />
            </div>
          ))}
        </div>

        {hover !== null && daily[hover] && (
          <div
            className="admin-chart-tooltip"
            style={{ left: `${((hover + 0.5) / daily.length) * 100}%` }}
            role="status"
          >
            <strong>{formatDay(daily[hover].day)}</strong>
            <span>{plural(daily[hover].bookings, "booking")}</span>
            {daily[hover].cancellations > 0 && (
              <span>{daily[hover].cancellations} cancelled</span>
            )}
          </div>
        )}
      </div>

      <div className="admin-chart-axis">
        {daily.map((d, i) => (
          <span key={d.day}>{i % labelEvery === 0 ? formatDay(d.day) : ""}</span>
        ))}
      </div>
    </figure>
  );
}

// ==========================================
// RENTALS AND BOOKINGS BY ZIP (table with inline bars)
// ==========================================
const ZIP_PREVIEW_ROWS = 8;

export function ZipTable({ rows, periodDays }) {
  const [showAll, setShowAll] = useState(false);
  const maxBookings = Math.max(1, ...rows.map((r) => r.bookings));

  // Busiest areas first.
  const sorted = useMemo(
    () =>
      [...rows].sort(
        (a, b) =>
          b.bookings - a.bookings ||
          Number(b.revenue) - Number(a.revenue) ||
          b.active_listings - a.active_listings
      ),
    [rows]
  );

  if (rows.length === 0) {
    return <p className="admin-empty">No listings yet.</p>;
  }

  const shown = showAll ? sorted : sorted.slice(0, ZIP_PREVIEW_ROWS);

  return (
    <div className="admin-card admin-zip-card">
      <div className="admin-card-head">
        <h3>
          <MapPin size={18} aria-hidden="true" />
          Rentals and bookings by ZIP code
        </h3>
        <span>Last {periodDays} days · {plural(rows.length, "ZIP code")}</span>
      </div>

    <div className="admin-table-wrap">
      <table className="admin-table">
        <caption className="visually-hidden">
          Rentals and bookings by ZIP code, last {periodDays} days
        </caption>
        <thead>
          <tr>
            <th scope="col">ZIP</th>
            <th scope="col">Location</th>
            <th scope="col" className="num">Active rentals</th>
            <th scope="col" className="num">New rentals</th>
            <th scope="col">Bookings</th>
            <th scope="col" className="num">Cancelled</th>
            <th scope="col" className="num">Revenue</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((row) => (
            <tr key={row.zip_code}>
              <td>{row.zip_code}</td>
              <td>
                {row.city && row.state
                  ? `${row.city}, ${row.state}`
                  : row.zip_code === "Unknown"
                    ? "Listings without a ZIP code"
                    : row.city || row.state || "—"}
              </td>
              <td className="num">{row.active_listings}</td>
              <td className="num">{row.new_listings}</td>
              <td>
                <div className="admin-inline-bar">
                  {row.bookings > 0 && (
                    <span
                      style={{ width: `${(row.bookings / maxBookings) * 100}%` }}
                      aria-hidden="true"
                    />
                  )}
                  <em>{row.bookings}</em>
                </div>
              </td>
              <td className="num">{row.cancellations}</td>
              <td className="num">{formatPrice(row.revenue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>

      {sorted.length > ZIP_PREVIEW_ROWS && (
        <button
          type="button"
          className="admin-show-more"
          onClick={() => setShowAll((value) => !value)}
          aria-expanded={showAll}
        >
          {showAll
            ? "Show fewer"
            : `Show all ${sorted.length} ZIP codes`}
        </button>
      )}
    </div>
  );
}
