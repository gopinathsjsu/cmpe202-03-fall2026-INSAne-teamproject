import { useCallback, useEffect, useMemo, useState } from "react";

import {
  Building2,
  CalendarCheck,
  Check,
  CircleDollarSign,
  ClipboardCheck,
  Copy,
  Eye,
  EyeOff,
  Hourglass,
  House,
  KeyRound,
  LayoutDashboard,
  Mail,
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
  DailyBookingsChart,
  StatTile,
  ZipTable,
} from "../components/AnalyticsCharts";
import { PERIODS, formatPrice, plural } from "../utils/analytics";
import {
  approvePasswordReset,
  approveProperty,
  createAdminProperty,
  deleteAdminProperty,
  dismissPasswordReset,
  getAdminAnalytics,
  getAllAdminProperties,
  getHosts,
  getPasswordResets,
  rejectProperty,
  setAdminPropertyStatus,
  updateAdminProperty,
} from "../services/adminProperties";
import { STATUS_LABELS } from "../utils/adminListingForm";
import { formatLocation } from "../utils/address";
import { countryName } from "../utils/countries";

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
// PASSWORD RESETS TAB
// Forgot-password requests wait here when email
// isn't set up (or an email failed to send).
// ==========================================
function formatWhen(value) {
  return new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function PasswordResetsTab({ resets, reload, onMessage }) {
  const [busyId, setBusyId] = useState(null);
  const [issued, setIssued] = useState(null);
  const [copied, setCopied] = useState(false);

  async function approve(request) {
    if (
      !window.confirm(
        `Create a reset link for ${request.name} (${request.email})? Only send it to the account owner.`
      )
    ) {
      return;
    }

    setBusyId(request.id);
    onMessage({ error: "", message: "" });

    try {
      const data = await approvePasswordReset(request.id);
      setIssued({
        link: `${window.location.origin}${data.resetPath}`,
        expiresAt: data.expiresAt,
        user: data.user,
      });
      setCopied(false);
      await reload();
    } catch (err) {
      onMessage({ error: err.message || "Failed to create the reset link.", message: "" });
    } finally {
      setBusyId(null);
    }
  }

  async function dismiss(request) {
    if (!window.confirm(`Dismiss the reset request from ${request.email}?`)) return;

    setBusyId(request.id);
    onMessage({ error: "", message: "" });

    try {
      await dismissPasswordReset(request.id);
      await reload();
      onMessage({ error: "", message: `Request from ${request.email} dismissed.` });
    } catch (err) {
      onMessage({ error: err.message || "Failed to dismiss the request.", message: "" });
    } finally {
      setBusyId(null);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(issued.link);
      setCopied(true);
    } catch {
      onMessage({ error: "Couldn't copy. Select the link and copy it.", message: "" });
    }
  }

  const mailto = issued
    ? `mailto:${encodeURIComponent(issued.user.email)}?subject=${encodeURIComponent(
        "Reset your Insane Stays password"
      )}&body=${encodeURIComponent(
        `Hi ${issued.user.name},\n\nUse this link to choose a new password. It works once, for 1 hour:\n\n${issued.link}\n\nIf you didn't ask for this, ignore this email.\n\n— Insane Stays`
      )}`
    : "";

  return (
    <section aria-labelledby="resets-heading">
      <div className="admin-section-head">
        <h2 id="resets-heading">Password reset requests</h2>
      </div>

      <p className="reset-mode-note">
        {resets.emailEnabled
          ? "Reset links are emailed to users automatically. Requests show up here only if an email couldn't be sent."
          : "Email isn't set up yet, so forgot-password requests wait here. Approve a request to get a one-time link, then send it to the user."}
      </p>

      {issued && (
        <div className="reset-issued" role="status">
          <div className="reset-issued-head">
            <strong>Reset link for {issued.user.name}</strong>
            <span>Works once, until {formatWhen(issued.expiresAt)}. It won't be shown again.</span>
          </div>
          <input
            className="reset-issued-link"
            value={issued.link}
            readOnly
            onFocus={(event) => event.target.select()}
            aria-label="Reset link"
          />
          <div className="admin-actions">
            <button type="button" className="admin-approve-btn" onClick={copyLink}>
              {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              {copied ? "Copied" : "Copy link"}
            </button>
            <a className="admin-secondary-btn" href={mailto}>
              <Mail size={16} aria-hidden="true" />
              Email {issued.user.email}
            </a>
            <button type="button" className="admin-secondary-btn" onClick={() => setIssued(null)}>
              Done
            </button>
          </div>
        </div>
      )}

      {resets.requests.length === 0 ? (
        <div className="admin-empty-state">
          <span className="admin-empty-icon" aria-hidden="true">
            <KeyRound size={28} />
          </span>
          <h3>No reset requests</h3>
          <p>When someone uses Forgot password, their request will show up here.</p>
        </div>
      ) : (
        <ul className="reset-requests">
          {resets.requests.map((request) => (
            <li key={request.id} className="reset-request">
              <div>
                <strong>{request.name}</strong>
                <span>
                  {request.email} · {request.role === "host" ? "Host" : request.role === "admin" ? "Admin" : "Guest"}
                </span>
                <span>Requested {formatWhen(request.requested_at)}</span>
              </div>
              <div className="admin-actions">
                <button
                  type="button"
                  className="admin-approve-btn"
                  onClick={() => approve(request)}
                  disabled={busyId !== null}
                >
                  {busyId === request.id ? "Working…" : "Approve and create link"}
                </button>
                <button
                  type="button"
                  className="admin-reject-btn"
                  onClick={() => dismiss(request)}
                  disabled={busyId !== null}
                >
                  Dismiss
                </button>
              </div>
            </li>
          ))}
        </ul>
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
  const [resets, setResets] = useState({ requests: [], emailEnabled: false });

  // Password resets load on their own so a problem there
  // never blocks the listings.
  const loadResets = useCallback(async () => {
    try {
      setResets(await getPasswordResets());
    } catch (err) {
      console.error("Password reset requests:", err);
    }
  }, []);

  const reload = useCallback(async () => {
    const [allProperties, hostList] = await Promise.all([
      getAllAdminProperties(),
      getHosts(),
      loadResets(),
    ]);

    setProperties(allProperties);
    setHosts(hostList);
    setUpdatedAt(new Date());
  }, [loadResets]);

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

    getPasswordResets()
      .then((data) => active && setResets(data))
      .catch((err) => console.error("Password reset requests:", err));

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
    {
      id: "resets",
      label: "Password resets",
      icon: KeyRound,
      count: resets.requests.length,
      alert: resets.requests.length > 0,
    },
  ];

  return (
    <div className="admin-dashboard">
      <div className="admin-page-head">
        <div>
          <h1>Dashboard</h1>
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

      {(tab === "properties" || tab === "approvals") && loading && <p>Loading properties…</p>}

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

      {tab === "resets" && (
        <PasswordResetsTab resets={resets} reload={loadResets} onMessage={setNotice} />
      )}
    </div>
  );
}
