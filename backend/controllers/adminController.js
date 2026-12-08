const { pool } = require("../config/db");
const { notifyListingApproved } = require("../services/listingNotifications");

// GET /api/admin/properties/pending
const getPendingProperties = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         p.*,
         u.name AS host_name,
         u.email AS host_email
       FROM properties p
       JOIN users u ON p.host_id = u.id
       WHERE p.status = 'pending'
       ORDER BY p.created_at ASC, p.id ASC`
    );

    return res.status(200).json({
      properties: result.rows
    });
  } catch (error) {
    console.error("Get pending properties error:", error.message);

    return res.status(500).json({
      message: "Failed to retrieve pending properties"
    });
  }
};

// PATCH /api/admin/properties/:id/approve
const approveProperty = async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^[1-9]\d*$/.test(id)) {
      return res.status(400).json({
        message: "Invalid property ID"
      });
    }

    const result = await pool.query(
      `UPDATE properties
       SET status = 'approved'
       WHERE id = $1 AND status = 'pending'
       RETURNING *`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Pending property not found"
      });
    }

    // Tell the host (chat + email) without delaying the response.
    notifyListingApproved(result.rows[0], req.user.id);

    return res.status(200).json({
      message: "Property approved successfully",
      property: result.rows[0]
    });
  } catch (error) {
    console.error("Approve property error:", error.message);

    return res.status(500).json({
      message: "Failed to approve property"
    });
  }
};

// PATCH /api/admin/properties/:id/reject
const rejectProperty = async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^[1-9]\d*$/.test(id)) {
      return res.status(400).json({
        message: "Invalid property ID"
      });
    }

    const result = await pool.query(
      `UPDATE properties
       SET status = 'rejected'
       WHERE id = $1 AND status = 'pending'
       RETURNING *`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Pending property not found"
      });
    }

    return res.status(200).json({
      message: "Property rejected successfully",
      property: result.rows[0]
    });
  } catch (error) {
    console.error("Reject property error:", error.message);

    return res.status(500).json({
      message: "Failed to reject property"
    });
  }
};

// ==========================================
// ADMIN PROPERTY MANAGEMENT AND ANALYTICS
// ==========================================
const {
  validatePropertyBody,
  isPositiveId,
  insertProperty,
  updatePropertyRecord,
  deletePropertyRecord,
  scheduleConflictsWithBookings,
} = require("./propertyController");

const PROPERTY_STATUSES = ["pending", "approved", "rejected"];
const ANALYTICS_PERIODS = [30, 60, 90];

// Optional status in an admin request body.
function readStatus(value, fallback) {
  if (value === undefined || value === null || value === "") {
    return { status: fallback };
  }

  if (!PROPERTY_STATUSES.includes(value)) {
    return { error: "Status must be pending, approved, or rejected" };
  }

  return { status: value };
}

// GET /api/admin/properties?status=&q=
// Every listing, any status, with host and booking counts.
const getAllProperties = async (req, res) => {
  try {
    const { status, q } = req.query;

    if (status && !PROPERTY_STATUSES.includes(status)) {
      return res.status(400).json({
        message: "Status must be pending, approved, or rejected"
      });
    }

    const search =
      typeof q === "string" && q.trim() ? `%${q.trim()}%` : null;

    const result = await pool.query(
      `SELECT
         p.*,
         u.name AS host_name,
         u.email AS host_email,
         COUNT(b.id)::int AS booking_count,
         COUNT(b.id) FILTER (
           WHERE b.status = 'confirmed'
         )::int AS confirmed_bookings
       FROM properties p
       JOIN users u ON u.id = p.host_id
       LEFT JOIN bookings b ON b.property_id = p.id
       WHERE ($1::text IS NULL OR p.status = $1)
         AND (
           $2::text IS NULL
           OR p.title ILIKE $2
           OR p.city ILIKE $2
           OR p.state ILIKE $2
           OR p.zip_code ILIKE $2
           OR u.name ILIKE $2
           OR u.email ILIKE $2
         )
       GROUP BY p.id, u.name, u.email
       ORDER BY p.created_at DESC, p.id DESC`,
      [status || null, search]
    );

    return res.status(200).json({
      properties: result.rows
    });
  } catch (error) {
    console.error("Admin list properties error:", error.message);

    return res.status(500).json({
      message: "Failed to retrieve properties"
    });
  }
};

// GET /api/admin/hosts
// Host accounts an admin can assign a new listing to.
const getHosts = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, email
       FROM users
       WHERE role = 'host'
       ORDER BY name ASC, id ASC`
    );

    return res.status(200).json({
      hosts: result.rows
    });
  } catch (error) {
    console.error("Admin list hosts error:", error.message);

    return res.status(500).json({
      message: "Failed to retrieve hosts"
    });
  }
};

// POST /api/admin/properties
// Creates a listing for a host. Approved by default,
// since an admin is creating it.
const createPropertyAsAdmin = async (req, res) => {
  try {
    const { hostId } = req.body || {};

    if (!isPositiveId(hostId)) {
      return res.status(400).json({
        message: "Choose the host who owns this listing"
      });
    }

    const statusResult = readStatus(req.body.status, "approved");

    if (statusResult.error) {
      return res.status(400).json({ message: statusResult.error });
    }

    const validation = validatePropertyBody(req.body, {
      creating: true
    });

    if (validation.error) {
      return res.status(400).json({ message: validation.error });
    }

    const host = await pool.query(
      `SELECT id FROM users WHERE id = $1 AND role = 'host'`,
      [hostId]
    );

    if (host.rows.length === 0) {
      return res.status(400).json({
        message: "The selected owner is not a host account"
      });
    }

    const property = await insertProperty(
      hostId,
      validation.values,
      statusResult.status
    );

    return res.status(201).json({
      message: "Property created",
      property
    });
  } catch (error) {
    console.error("Admin create property error:", error.message);

    return res.status(500).json({
      message: "Failed to create property"
    });
  }
};

// PUT /api/admin/properties/:id
// Edits any listing. Status is kept unless given.
const updatePropertyAsAdmin = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isPositiveId(id)) {
      return res.status(400).json({ message: "Invalid property ID" });
    }

    const statusResult = readStatus(req.body?.status, null);

    if (statusResult.error) {
      return res.status(400).json({ message: statusResult.error });
    }

    const validation = validatePropertyBody(req.body);

    if (validation.error) {
      return res.status(400).json({ message: validation.error });
    }

    if (
      await scheduleConflictsWithBookings(id, validation.values.schedule)
    ) {
      return res.status(409).json({
        message:
          "Availability change conflicts with an existing confirmed booking"
      });
    }

    const property = await updatePropertyRecord(id, validation.values, {
      status: statusResult.status
    });

    if (!property) {
      return res.status(404).json({ message: "Property not found" });
    }

    return res.status(200).json({
      message: "Property updated",
      property
    });
  } catch (error) {
    console.error("Admin update property error:", error.message);

    return res.status(500).json({
      message: "Failed to update property"
    });
  }
};

// PATCH /api/admin/properties/:id/status
// Publish, hide (reject), or send back to review.
const setPropertyStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!isPositiveId(id)) {
      return res.status(400).json({ message: "Invalid property ID" });
    }

    if (!PROPERTY_STATUSES.includes(status)) {
      return res.status(400).json({
        message: "Status must be pending, approved, or rejected"
      });
    }

    // Also read the old status, to tell the host only when
    // a listing goes live (not when it was already live).
    const result = await pool.query(
      `UPDATE properties p
       SET status = $2
       FROM (
         SELECT id, status AS previous_status
         FROM properties
         WHERE id = $1
         FOR UPDATE
       ) old
       WHERE p.id = old.id
       RETURNING p.*, old.previous_status`,
      [id, status]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Property not found" });
    }

    const { previous_status: previousStatus, ...property } = result.rows[0];
    result.rows[0] = property;

    if (status === "approved" && previousStatus !== "approved") {
      notifyListingApproved(property, req.user.id);
    }

    return res.status(200).json({
      message: `Property marked ${status}`,
      property: result.rows[0]
    });
  } catch (error) {
    console.error("Admin set status error:", error.message);

    return res.status(500).json({
      message: "Failed to update property status"
    });
  }
};

// DELETE /api/admin/properties/:id
// Listings with bookings or reviews keep their history:
// they can be hidden (rejected) instead.
const deletePropertyAsAdmin = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isPositiveId(id)) {
      return res.status(400).json({ message: "Invalid property ID" });
    }

    const outcome = await deletePropertyRecord(id);

    if (outcome === "deleted") {
      return res.status(200).json({
        message: "Property deleted",
        property: { id }
      });
    }

    if (outcome === "not_found") {
      return res.status(404).json({ message: "Property not found" });
    }

    return res.status(409).json({
      message:
        "This property has bookings or reviews, so it can't be deleted. Hide it instead to remove it from the site."
    });
  } catch (error) {
    console.error("Admin delete property error:", error.message);

    return res.status(500).json({
      message: "Failed to delete property"
    });
  }
};

// GET /api/admin/analytics?days=30|60|90
// Platform totals, bookings per day, rentals and bookings
// by ZIP code, and top listings for the period. Bookings
// count toward the period in which they were made.
const getAnalytics = async (req, res) => {
  try {
    const days = Number(req.query.days || 30);

    if (!ANALYTICS_PERIODS.includes(days)) {
      return res.status(400).json({
        message: "days must be 30, 60, or 90"
      });
    }

    const since = `now() - make_interval(days => $1::int)`;

    const [summary, daily, byZip, topProperties] = await Promise.all([
      pool.query(
        `SELECT
           (SELECT COUNT(*) FROM users WHERE role = 'customer')::int AS customers,
           (SELECT COUNT(*) FROM users WHERE role = 'host')::int AS hosts,
           (SELECT COUNT(*) FROM properties WHERE status = 'approved')::int AS approved_listings,
           (SELECT COUNT(*) FROM properties WHERE status = 'pending')::int AS pending_listings,
           (SELECT COUNT(*) FROM properties WHERE status = 'rejected')::int AS rejected_listings,
           (SELECT COUNT(*) FROM properties WHERE created_at >= ${since})::int AS new_listings,
           COUNT(*) FILTER (WHERE b.status = 'confirmed')::int AS confirmed_bookings,
           COUNT(*) FILTER (WHERE b.status = 'cancelled')::int AS cancelled_bookings,
           COALESCE(SUM(b.total_price) FILTER (WHERE b.status = 'confirmed'), 0)::float8 AS revenue,
           COALESCE(SUM(b.check_out - b.check_in) FILTER (WHERE b.status = 'confirmed'), 0)::int AS nights_booked
         FROM bookings b
         WHERE b.created_at >= ${since}`,
        [days]
      ),
      pool.query(
        `SELECT
           to_char(d, 'YYYY-MM-DD') AS day,
           COUNT(b.id) FILTER (WHERE b.status = 'confirmed')::int AS bookings,
           COUNT(b.id) FILTER (WHERE b.status = 'cancelled')::int AS cancellations
         FROM generate_series(
           current_date - ($1::int - 1),
           current_date,
           interval '1 day'
         ) AS d
         LEFT JOIN bookings b ON b.created_at::date = d::date
         GROUP BY d
         ORDER BY d`,
        [days]
      ),
      pool.query(
        `WITH listings AS (
           SELECT
             COALESCE(zip_code, 'Unknown') AS zip_code,
             -- Rows without a ZIP can span many places.
             CASE WHEN COUNT(DISTINCT city) = 1 THEN MIN(city) END AS city,
             CASE WHEN COUNT(DISTINCT state) = 1 THEN MIN(state) END AS state,
             COUNT(*) FILTER (WHERE status = 'approved')::int AS active_listings,
             COUNT(*) FILTER (WHERE created_at >= ${since})::int AS new_listings
           FROM properties
           GROUP BY 1
         ),
         period_bookings AS (
           SELECT
             COALESCE(p.zip_code, 'Unknown') AS zip_code,
             COUNT(*) FILTER (WHERE b.status = 'confirmed')::int AS bookings,
             COUNT(*) FILTER (WHERE b.status = 'cancelled')::int AS cancellations,
             COALESCE(SUM(b.total_price) FILTER (WHERE b.status = 'confirmed'), 0)::float8 AS revenue
           FROM bookings b
           JOIN properties p ON p.id = b.property_id
           WHERE b.created_at >= ${since}
           GROUP BY 1
         )
         SELECT
           l.zip_code, l.city, l.state, l.active_listings, l.new_listings,
           COALESCE(pb.bookings, 0) AS bookings,
           COALESCE(pb.cancellations, 0) AS cancellations,
           COALESCE(pb.revenue, 0) AS revenue
         FROM listings l
         LEFT JOIN period_bookings pb USING (zip_code)
         ORDER BY (l.zip_code = 'Unknown'), bookings DESC, revenue DESC,
           active_listings DESC, l.zip_code
         LIMIT 50`,
        [days]
      ),
      pool.query(
        `SELECT
           p.id, p.title, p.city, p.state, p.zip_code, p.country,
           COUNT(b.id)::int AS bookings,
           COALESCE(SUM(b.total_price), 0)::float8 AS revenue
         FROM bookings b
         JOIN properties p ON p.id = b.property_id
         WHERE b.status = 'confirmed'
           AND b.created_at >= ${since}
         GROUP BY p.id
         ORDER BY bookings DESC, revenue DESC
         LIMIT 5`,
        [days]
      )
    ]);

    return res.status(200).json({
      periodDays: days,
      summary: summary.rows[0],
      daily: daily.rows,
      byZip: byZip.rows,
      topProperties: topProperties.rows
    });
  } catch (error) {
    console.error("Admin analytics error:", error.message);

    return res.status(500).json({
      message: "Failed to load analytics"
    });
  }
};

module.exports = {
  getPendingProperties,
  approveProperty,
  rejectProperty,
  getAllProperties,
  getHosts,
  createPropertyAsAdmin,
  updatePropertyAsAdmin,
  setPropertyStatus,
  deletePropertyAsAdmin,
  getAnalytics
};
