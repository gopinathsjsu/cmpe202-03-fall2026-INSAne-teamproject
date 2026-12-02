const express = require("express");

const {
  getWishlist,
  addToWishlist,
  removeFromWishlist
} = require("../controllers/wishlistController");

const {
  authenticate,
  authorize
} = require("../middleware/authMiddleware");

const router = express.Router();

// Every wishlist route is for logged-in customers.
router.use(authenticate, authorize("customer"));

// ==========================================
// CUSTOMER: VIEW WISHLIST
// ==========================================
router.get("/", getWishlist);

// ==========================================
// CUSTOMER: SAVE / UNSAVE A PROPERTY
// ==========================================
router.put("/:propertyId", addToWishlist);
router.delete("/:propertyId", removeFromWishlist);

module.exports = router;
