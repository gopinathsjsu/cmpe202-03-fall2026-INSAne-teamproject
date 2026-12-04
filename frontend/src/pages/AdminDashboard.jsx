import { useCallback, useEffect, useMemo, useState } from "react";

import AdminPropertyForm from "../components/AdminPropertyForm";
import {
  approveProperty,
  createAdminProperty,
  deleteAdminProperty,
  getAdminAnalytics,
  getAllAdminProperties,
  getHosts,
  rejectProperty,
  setAdminPropertyStatus,
  updateAdminProperty,
} from "../services/adminProperties";
import { STATUS_LABELS } from "../utils/adminListingForm";
import { formatLocation } from "../utils/address";
import { countryName } from "../utils/countries";

const PERIODS = [30, 60, 90];

// ==========================================
// FORMATTERS
// ==========================================
function formatPrice(value) {
  return Number(value || 0).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

function formatDay(isoDay) {
  return new Date(`${isoDay}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

// ==========================================
// KPI TILE
// ==========================================
function StatTile({ label, value, note }) {
  return (
    <div className="admin-stat-card">
      <h3>{label}</h3>
      <h2>{value}</h2>
      {note && <p className="admin-stat-note">{note}</p>}
    </div>
  );
}

// ==========================================
// BOOKINGS PER DAY (single-series column chart)
// ==========================================
function DailyBookingsChart({ daily }) {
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
function ZipTable({ rows, periodDays }) {
  const maxBookings = Math.max(1, ...rows.map((r) => r.bookings));

  if (rows.length === 0) {
    return <p>No listings yet.</p>;
  }

  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <caption>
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
          {rows.map((row) => (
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
  );
}

// ==========================================
// OVERVIEW TAB
// ==========================================
function OverviewTab({ refreshKey }) {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    getAdminAnalytics(days)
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
  }, [days, refreshKey]);

  const loading = !data || data.periodDays !== days;
  const s = data?.summary;

  return (
    <section aria-labelledby="overview-heading">
      <div className="admin-section-head">
        <h2 id="overview-heading">Platform analytics</h2>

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

      {!error && loading && <p>Loading analytics…</p>}

      {!error && !loading && (
        <>
          <div className="admin-stats admin-stats-wide">
            <StatTile label="Bookings" value={s.confirmed_bookings} note={`last ${days} days`} />
            <StatTile label="Revenue" value={formatPrice(s.revenue)} note={`last ${days} days`} />
            <StatTile label="Nights booked" value={s.nights_booked} note={`${s.cancelled_bookings} cancellations`} />
            <StatTile label="Published rentals" value={s.approved_listings} note={`${s.new_listings} new this period`} />
            <StatTile label="Pending review" value={s.pending_listings} note={`${s.rejected_listings} hidden`} />
            <StatTile label="Users" value={s.customers + s.hosts} note={`${s.customers} guests · ${s.hosts} hosts`} />
          </div>

          <DailyBookingsChart daily={data.daily} />

          <ZipTable rows={data.byZip} periodDays={days} />

          <h3 className="admin-subheading">Top listings, last {days} days</h3>
          {data.topProperties.length === 0 ? (
            <p>No confirmed bookings in this period.</p>
          ) : (
            <ol className="admin-top-list">
              {data.topProperties.map((p) => (
                <li key={p.id}>
                  <span>
                    <strong>{p.title}</strong> · {formatLocation(p, { withZip: true })}
                  </span>
                  <span>
                    {plural(p.bookings, "booking")} · {formatPrice(p.revenue)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}

// ==========================================
// STATUS BADGE (text label, never color alone)
// ==========================================
function StatusBadge({ status }) {
  return (
    <span className={`admin-badge admin-badge-${status}`}>
      {STATUS_LABELS[status] || status}
    </span>
  );
}

// ==========================================
// PROPERTIES TAB
// ==========================================
function PropertiesTab({ properties, hosts, reload, onMessage }) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [editing, setEditing] = useState(undefined); // undefined closed, null new
  const [busyId, setBusyId] = useState(null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();

    return properties.filter((p) => {
      if (statusFilter && p.status !== statusFilter) return false;
      if (!q) return true;

      return [p.title, p.city, p.state, p.zip_code, countryName(p.country), p.host_name, p.host_email]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q));
    });
  }, [properties, query, statusFilter]);

  async function run(listing, action, successText) {
    setBusyId(listing.id);
    onMessage({ error: "", message: "" });

    try {
      await action();
      await reload();
      onMessage({ error: "", message: successText });
    } catch (err) {
      onMessage({ error: err.message || "Action failed.", message: "" });
    } finally {
      setBusyId(null);
    }
  }

  function toggleVisibility(listing) {
    const next = listing.status === "approved" ? "rejected" : "approved";

    return run(
      listing,
      () => setAdminPropertyStatus(listing.id, next),
      `"${listing.title}" is now ${STATUS_LABELS[next].toLowerCase()}.`
    );
  }

  function remove(listing) {
    if (!window.confirm(`Delete "${listing.title}"? This can't be undone.`)) return;

    return run(listing, () => deleteAdminProperty(listing.id), `"${listing.title}" was deleted.`);
  }

  async function save(payload) {
    if (editing) {
      await updateAdminProperty(editing.id, payload);
      onMessage({ error: "", message: `"${payload.title}" was updated.` });
    } else {
      await createAdminProperty(payload);
      onMessage({ error: "", message: `"${payload.title}" was added.` });
    }

    setEditing(undefined);
    await reload();
  }

  return (
    <section aria-labelledby="properties-heading">
      <div className="admin-section-head">
        <h2 id="properties-heading">All properties</h2>
        <button type="button" className="primary-btn" onClick={() => setEditing(null)}>
          + Add property
        </button>
      </div>

      <div className="admin-filters">
        <input
          type="search"
          placeholder="Search title, city, state, ZIP, or host"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search properties"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <span className="admin-count">
          {visible.length} of {properties.length}
        </span>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table admin-property-table">
          <thead>
            <tr>
              <th scope="col">Property</th>
              <th scope="col">Location</th>
              <th scope="col">Host</th>
              <th scope="col" className="num">Price</th>
              <th scope="col" className="num">Bookings</th>
              <th scope="col">Status</th>
              <th scope="col"><span className="visually-hidden">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {visible.map((p) => (
              <tr key={p.id}>
                <td>
                  <div className="admin-property-cell">
                    {p.image_url ? (
                      <img src={p.image_url} alt="" />
                    ) : (
                      <div className="admin-thumb-empty">No photo</div>
                    )}
                    <strong>{p.title}</strong>
                  </div>
                </td>
                <td>
                  {formatLocation(p, { withZip: true })}
                </td>
                <td>{p.host_name}</td>
                <td className="num">{formatPrice(p.price_per_night)}</td>
                <td className="num">{p.booking_count}</td>
                <td><StatusBadge status={p.status} /></td>
                <td>
                  <div className="admin-row-actions">
                    <button type="button" onClick={() => setEditing(p)} disabled={busyId !== null}>
                      Edit
                    </button>
                    <button type="button" onClick={() => toggleVisibility(p)} disabled={busyId !== null}>
                      {busyId === p.id ? "…" : p.status === "approved" ? "Hide" : "Publish"}
                    </button>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => remove(p)}
                      disabled={busyId !== null}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {visible.length === 0 && <p className="admin-empty">No properties match.</p>}
      </div>

      {editing !== undefined && (
        <AdminPropertyForm
          listing={editing}
          hosts={hosts}
          onSave={save}
          onClose={() => setEditing(undefined)}
        />
      )}
    </section>
  );
}

// ==========================================
// APPROVALS TAB (pending listings)
// ==========================================
function ApprovalsTab({ pending, reload, onMessage }) {
  const [processingId, setProcessingId] = useState(null);

  async function decide(listing, status) {
    const action = status === "approved" ? "approve" : "reject";
    if (!window.confirm(`Are you sure you want to ${action} "${listing.title}"?`)) return;

    setProcessingId(listing.id);
    onMessage({ error: "", message: "" });

    try {
      if (status === "approved") await approveProperty(listing.id);
      else await rejectProperty(listing.id);

      await reload();
      onMessage({ error: "", message: `"${listing.title}" was ${status}.` });
    } catch (err) {
      onMessage({ error: err.message || `Failed to ${action} property.`, message: "" });
    } finally {
      setProcessingId(null);
    }
  }

  return (
    <section aria-labelledby="approvals-heading">
      <h2 id="approvals-heading">Pending property approvals</h2>

      {pending.length === 0 ? (
        <p>No pending listings.</p>
      ) : (
        <div className="admin-listings">
          {pending.map((listing) => (
            <div className="admin-listing-card" key={listing.id}>
              {listing.image_url ? (
                <img src={listing.image_url} alt={listing.title} className="admin-listing-image" />
              ) : (
                <div className="admin-listing-image admin-thumb-empty">No property image</div>
              )}

              <div className="admin-listing-info">
                <h3>{listing.title}</h3>
                <p>{formatLocation(listing, { withZip: true })}</p>
                <p>{formatPrice(listing.price_per_night)} / night</p>
                <p>Host: {listing.host_name} ({listing.host_email})</p>
                <p>Maximum guests: {listing.max_guests} · Bedrooms: {listing.bedrooms}</p>
                {listing.description && <p>{listing.description}</p>}
                {Array.isArray(listing.amenities) && listing.amenities.length > 0 && (
                  <p>Amenities: {listing.amenities.join(", ")}</p>
                )}
                {listing.available_from && listing.available_to && (
                  <p>
                    Availability: {String(listing.available_from).slice(0, 10)} to{" "}
                    {String(listing.available_to).slice(0, 10)}
                  </p>
                )}

                <div className="admin-actions">
                  <button
                    type="button"
                    className="admin-approve-btn"
                    onClick={() => decide(listing, "approved")}
                    disabled={processingId !== null}
                  >
                    {processingId === listing.id ? "Processing…" : "Approve"}
                  </button>
                  <button
                    type="button"
                    className="admin-reject-btn"
                    onClick={() => decide(listing, "rejected")}
                    disabled={processingId !== null}
                  >
                    {processingId === listing.id ? "Processing…" : "Reject"}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ==========================================
// ADMIN DASHBOARD
// ==========================================
export default function AdminDashboard() {
  const [tab, setTab] = useState("overview");
  const [properties, setProperties] = useState([]);
  const [hosts, setHosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState({ error: "", message: "" });
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);

  const reload = useCallback(async () => {
    const [allProperties, hostList] = await Promise.all([
      getAllAdminProperties(),
      getHosts(),
    ]);

    setProperties(allProperties);
    setHosts(hostList);
    setUpdatedAt(new Date());
  }, []);

  // Fetch the latest listings and analytics. Hosts can submit or
  // edit listings while this page is open, so it must not rely on
  // the data loaded when the page first opened.
  const refresh = useCallback(async () => {
    setRefreshing(true);
    setRefreshKey((key) => key + 1);

    try {
      await reload();
    } catch (err) {
      setNotice({ error: err.message || "Failed to refresh.", message: "" });
    } finally {
      setRefreshing(false);
    }
  }, [reload]);

  // Refresh when the admin comes back to this browser tab.
  useEffect(() => {
    function handleVisible() {
      if (document.visibilityState === "visible") refresh();
    }

    document.addEventListener("visibilitychange", handleVisible);
    window.addEventListener("focus", handleVisible);

    return () => {
      document.removeEventListener("visibilitychange", handleVisible);
      window.removeEventListener("focus", handleVisible);
    };
  }, [refresh]);

  useEffect(() => {
    let active = true;

    Promise.all([getAllAdminProperties(), getHosts()])
      .then(([allProperties, hostList]) => {
        if (active) {
          setProperties(allProperties);
          setHosts(hostList);
          setUpdatedAt(new Date());
        }
      })
      .catch((err) => active && setNotice({ error: err.message || "Failed to load properties.", message: "" }))
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, []);

  const pending = properties.filter((p) => p.status === "pending");

  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "properties", label: `Properties (${properties.length})` },
    { id: "approvals", label: `Approvals (${pending.length})` },
  ];

  return (
    <div className="admin-dashboard">
      <div className="admin-page-head">
        <div>
          <h1>Admin Dashboard</h1>
          <p>Analytics, property management, and listing approvals.</p>
        </div>

        <div className="admin-refresh">
          {updatedAt && (
            <span>
              Updated{" "}
              {updatedAt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
            </span>
          )}
          <button
            type="button"
            className="admin-secondary-btn"
            onClick={refresh}
            disabled={refreshing}
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>

      <div className="admin-tabs" role="tablist" aria-label="Admin sections">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={tab === t.id ? "active" : ""}
            onClick={() => {
              setTab(t.id);
              setNotice({ error: "", message: "" });
              refresh();
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {notice.error && <p className="error-message" role="alert">{notice.error}</p>}
      {notice.message && <p className="admin-success" role="status">{notice.message}</p>}

      {tab === "overview" && <OverviewTab refreshKey={refreshKey} />}

      {tab !== "overview" && loading && <p>Loading properties…</p>}

      {tab === "properties" && !loading && (
        <PropertiesTab
          properties={properties}
          hosts={hosts}
          reload={reload}
          onMessage={setNotice}
        />
      )}

      {tab === "approvals" && !loading && (
        <ApprovalsTab pending={pending} reload={reload} onMessage={setNotice} />
      )}
    </div>
  );
}
