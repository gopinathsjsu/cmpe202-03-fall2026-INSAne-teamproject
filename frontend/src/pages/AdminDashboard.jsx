import { useCallback, useEffect, useMemo, useState } from "react";

import {
  Building2,
  CalendarCheck,
  CircleDollarSign,
  ClipboardCheck,
  Eye,
  EyeOff,
  Hourglass,
  House,
  LayoutDashboard,
  MapPin,
  Moon,
  PartyPopper,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";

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
function StatTile({ label, value, note, icon: Icon, tone = "brand" }) {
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
const ZIP_PREVIEW_ROWS = 8;

function ZipTable({ rows, periodDays }) {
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

      {!error && loading && <p className="admin-loading">Loading analytics…</p>}

      {!error && !loading && (
        <>
          <div className="admin-stats admin-stats-wide">
            <StatTile icon={CalendarCheck} tone="brand" label="Bookings" value={s.confirmed_bookings} note={`last ${days} days`} />
            <StatTile icon={CircleDollarSign} tone="green" label="Revenue" value={formatPrice(s.revenue)} note={`last ${days} days`} />
            <StatTile icon={Moon} tone="violet" label="Nights booked" value={s.nights_booked} note={`${s.cancelled_bookings} cancellations`} />
            <StatTile icon={House} tone="blue" label="Published rentals" value={s.approved_listings} note={`${s.new_listings} new this period`} />
            <StatTile icon={Hourglass} tone="amber" label="Pending review" value={s.pending_listings} note={`${s.rejected_listings} hidden`} />
            <StatTile icon={Users} tone="teal" label="Users" value={s.customers + s.hosts} note={`${s.customers} guests · ${s.hosts} hosts`} />
          </div>

          <div className="admin-overview-grid">
            <DailyBookingsChart daily={data.daily} />

            <div className="admin-card admin-top-card">
              <div className="admin-card-head">
                <h3>
                  <Trophy size={18} aria-hidden="true" />
                  Top listings
                </h3>
                <span>Last {days} days</span>
              </div>

              {data.topProperties.length === 0 ? (
                <p className="admin-empty">No confirmed bookings in this period.</p>
              ) : (
                <ol className="admin-top-list">
                  {data.topProperties.map((p, index) => (
                    <li key={p.id}>
                      <span className="admin-top-rank" aria-hidden="true">
                        {index + 1}
                      </span>
                      <span className="admin-top-text">
                        <strong>{p.title}</strong>
                        <span>{formatLocation(p, { withZip: true })}</span>
                      </span>
                      <span className="admin-top-stats">
                        <strong>{formatPrice(p.revenue)}</strong>
                        <span>{plural(p.bookings, "booking")}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>

          <ZipTable rows={data.byZip} periodDays={days} />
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
        <button type="button" className="admin-primary-btn" onClick={() => setEditing(null)}>
          <Plus size={16} aria-hidden="true" />
          Add property
        </button>
      </div>

      <div className="admin-filters">
        <label className="admin-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            placeholder="Search title, city, state, ZIP, or host"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search properties"
          />
        </label>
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
                <td className="admin-muted-cell">
                  {formatLocation(p, { withZip: true })}
                </td>
                <td className="admin-nowrap">{p.host_name}</td>
                <td className="num">{formatPrice(p.price_per_night)}</td>
                <td className="num">{p.booking_count}</td>
                <td><StatusBadge status={p.status} /></td>
                <td>
                  <div className="admin-row-actions">
                    <button
                      type="button"
                      onClick={() => setEditing(p)}
                      disabled={busyId !== null}
                      aria-label={`Edit ${p.title}`}
                      title="Edit"
                    >
                      <Pencil size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleVisibility(p)}
                      disabled={busyId !== null}
                      aria-label={`${p.status === "approved" ? "Hide" : "Publish"} ${p.title}`}
                      title={p.status === "approved" ? "Hide from guests" : "Publish"}
                    >
                      {busyId === p.id ? (
                        <RefreshCw size={15} className="admin-spin" aria-hidden="true" />
                      ) : p.status === "approved" ? (
                        <EyeOff size={15} aria-hidden="true" />
                      ) : (
                        <Eye size={15} aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => remove(p)}
                      disabled={busyId !== null}
                      aria-label={`Delete ${p.title}`}
                      title="Delete"
                    >
                      <Trash2 size={15} aria-hidden="true" />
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
      <div className="admin-section-head">
        <h2 id="approvals-heading">Pending approvals</h2>
      </div>

      {pending.length === 0 ? (
        <div className="admin-empty-state">
          <span className="admin-empty-icon" aria-hidden="true">
            <PartyPopper size={28} />
          </span>
          <h3>You're all caught up</h3>
          <p>New listings from hosts will show up here for review.</p>
        </div>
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
                <div className="admin-listing-title">
                  <h3>{listing.title}</h3>
                  <StatusBadge status={listing.status} />
                </div>
                <p className="admin-listing-meta">
                  {formatLocation(listing, { withZip: true })} ·{" "}
                  <strong>{formatPrice(listing.price_per_night)}</strong> / night
                </p>
                <p className="admin-listing-meta">
                  Host: {listing.host_name} ({listing.host_email})
                </p>
                <p className="admin-listing-meta">
                  Up to {plural(listing.max_guests, "guest")} · {plural(listing.bedrooms, "bedroom")}
                </p>
                {listing.description && <p className="admin-listing-desc">{listing.description}</p>}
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
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "properties", label: "Properties", icon: Building2, count: properties.length },
    { id: "approvals", label: "Approvals", icon: ClipboardCheck, count: pending.length, alert: pending.length > 0 },
  ];

  return (
    <div className="admin-dashboard">
      <div className="admin-page-head">
        <div>
          <h1>Admin dashboard</h1>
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
            <RefreshCw
              size={15}
              className={refreshing ? "admin-spin" : ""}
              aria-hidden="true"
            />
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
            <t.icon size={17} aria-hidden="true" />
            {t.label}
            {t.count !== undefined && (
              <span className={`admin-tab-count${t.alert ? " is-alert" : ""}`}>
                {t.count}
              </span>
            )}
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
