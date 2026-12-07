const { pool } = require("../config/db");

const ANALYTICS_PERIODS = [30, 60, 90];

// GET /api/properties/mine/analytics?days=30|60|90
// The signed-in host's totals, bookings per day, rentals
// and bookings by ZIP code, and per-listing results for
// the period. Only the host's own listings are counted.
// Bookings count toward the period in which they were made.
const getHostAnalytics = async (req, res) => {
  try {
    const days = Number(req.query.days || 30);

    if (!ANALYTICS_PERIODS.includes(days)) {
      return res.status(400).json({
        message: "days must be 30, 60, or 90"
      });
    }

    const hostId = req.user.id;
    const since = `now() - make_interval(days => $1::int)`;
    const params = [days, hostId];

    const [summary, daily, byZip, listings] = await Promise.all([
      pool.query(
        `SELECT
           (SELECT COUNT(*) FROM properties WHERE host_id = $2)::int AS total_listings,
           (SELECT COUNT(*) FROM properties WHERE host_id = $2 AND status = 'approved')::int AS approved_listings,
           (SELECT COUNT(*) FROM properties WHERE host_id = $2 AND status = 'pending')::int AS pending_listings,
           (SELECT COUNT(*) FROM properties WHERE host_id = $2 AND status = 'rejected')::int AS rejected_listings,
           (SELECT COUNT(*) FROM properties WHERE host_id = $2 AND created_at >= ${since})::int AS new_listings,
           COUNT(b.id) FILTER (WHERE b.status = 'confirmed')::int AS confirmed_bookings,
           COUNT(b.id) FILTER (WHERE b.status = 'cancelled')::int AS cancelled_bookings,
           COALESCE(SUM(b.total_price) FILTER (WHERE b.status = 'confirmed'), 0)::float8 AS revenue,
           COALESCE(SUM(b.check_out - b.check_in) FILTER (WHERE b.status = 'confirmed'), 0)::int AS nights_booked
         FROM bookings b
         JOIN properties p ON p.id = b.property_id
         WHERE p.host_id = $2
           AND b.created_at >= ${since}`,
        params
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
         LEFT JOIN (
           SELECT b.id, b.status, b.created_at
           FROM bookings b
           JOIN properties p ON p.id = b.property_id
           WHERE p.host_id = $2
         ) b ON b.created_at::date = d::date
         GROUP BY d
         ORDER BY d`,
        params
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
           WHERE host_id = $2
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
           WHERE p.host_id = $2
             AND b.created_at >= ${since}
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
           active_listings DESC, l.zip_code`,
        params
      ),
      pool.query(
        `SELECT
           p.id, p.title, p.city, p.state, p.zip_code, p.country, p.status,
           COUNT(b.id) FILTER (WHERE b.status = 'confirmed')::int AS bookings,
           COUNT(b.id) FILTER (WHERE b.status = 'cancelled')::int AS cancellations,
           COALESCE(SUM(b.check_out - b.check_in) FILTER (WHERE b.status = 'confirmed'), 0)::int AS nights_booked,
           COALESCE(SUM(b.total_price) FILTER (WHERE b.status = 'confirmed'), 0)::float8 AS revenue
         FROM properties p
         LEFT JOIN bookings b
           ON b.property_id = p.id
          AND b.created_at >= ${since}
         WHERE p.host_id = $2
         GROUP BY p.id
         ORDER BY bookings DESC, revenue DESC, p.title`,
        params
      )
    ]);

    return res.status(200).json({
      periodDays: days,
      summary: summary.rows[0],
      daily: daily.rows,
      byZip: byZip.rows,
      listings: listings.rows
    });
  } catch (error) {
    console.error("Host analytics error:", error.message);

    return res.status(500).json({
      message: "Failed to load analytics"
    });
  }
};

module.exports = {
  getHostAnalytics
};
