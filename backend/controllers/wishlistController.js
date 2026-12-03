const { pool } = require("../config/db");

function validId(value) {
  return /^[1-9]\d{0,17}$/.test(String(value));
}

// ==========================================
// GET /api/wishlist
// CUSTOMER: LIST SAVED PROPERTIES
// Newest first. Only approved listings are shown,
// so a listing that is taken down drops off.
// ==========================================
async function getWishlist(req, res) {
  try {
    const result = await pool.query(
      `SELECT
         p.id,
         p.title,
         p.city,
         p.state,
         p.country,
         p.price_per_night,
         p.max_guests,
         p.bedrooms,
         p.amenities,
         p.image_url,
         w.created_at AS saved_at
       FROM wishlist_items w
       JOIN properties p
         ON p.id = w.property_id
       WHERE w.user_id = $1
         AND p.status = 'approved'
       ORDER BY w.created_at DESC, w.id DESC`,
      [req.user.id]
    );

    return res.status(200).json({
      properties: result.rows
    });
  } catch (error) {
    console.error("Get wishlist error:", error);

    return res.status(500).json({
      message: "Failed to load wishlist"
    });
  }
}

// ==========================================
// PUT /api/wishlist/:propertyId
// CUSTOMER: SAVE A PROPERTY (idempotent)
// ==========================================
async function addToWishlist(req, res) {
  try {
    const { propertyId } = req.params;

    if (!validId(propertyId)) {
      return res.status(400).json({
        message: "Invalid property ID"
      });
    }

    const property = await pool.query(
      "SELECT id FROM properties WHERE id = $1 AND status = 'approved'",
      [propertyId]
    );

    if (property.rows.length === 0) {
      return res.status(404).json({
        message: "Property not found"
      });
    }

    await pool.query(
      `INSERT INTO wishlist_items (user_id, property_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, property_id) DO NOTHING`,
      [req.user.id, propertyId]
    );

    return res.status(200).json({
      saved: true,
      propertyId: Number(propertyId)
    });
  } catch (error) {
    console.error("Add to wishlist error:", error);

    return res.status(500).json({
      message: "Failed to save property"
    });
  }
}

// ==========================================
// DELETE /api/wishlist/:propertyId
// CUSTOMER: REMOVE A SAVED PROPERTY (idempotent)
// ==========================================
async function removeFromWishlist(req, res) {
  try {
    const { propertyId } = req.params;

    if (!validId(propertyId)) {
      return res.status(400).json({
        message: "Invalid property ID"
      });
    }

    await pool.query(
      "DELETE FROM wishlist_items WHERE user_id = $1 AND property_id = $2",
      [req.user.id, propertyId]
    );

    return res.status(200).json({
      saved: false,
      propertyId: Number(propertyId)
    });
  } catch (error) {
    console.error("Remove from wishlist error:", error);

    return res.status(500).json({
      message: "Failed to remove property"
    });
  }
}

module.exports = {
  getWishlist,
  addToWishlist,
  removeFromWishlist
};
