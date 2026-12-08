const express = require("express");

const {
  createProperty,
  getMyProperties,
  getApprovedProperties,
  getPropertyById,
  getPropertyNearbyPlaces,
  getPropertyWeather,
  getPropertyAvailability,
  updateProperty,
  deleteProperty
} = require("../controllers/propertyController");

const {
  getHostAnalytics
} = require("../controllers/hostAnalyticsController");

const {
  authenticate,
  authorize
} = require("../middleware/authMiddleware");

const router = express.Router();

// ==========================================
// PUBLIC ROUTES
// ==========================================

// Retrieve all approved properties
router.get("/", getApprovedProperties);

// ==========================================
// HOST ROUTES
// ==========================================

// Retrieve properties belonging to host
router.get(
  "/mine",
  authenticate,
  authorize("host"),
  getMyProperties
);

// Analytics for the host's own listings
// (?days=30|60|90)
router.get(
  "/mine/analytics",
  authenticate,
  authorize("host"),
  getHostAnalytics
);

// Create a new property
router.post(
  "/",
  authenticate,
  authorize("host"),
  createProperty
);

// Update a property belonging to host
router.put(
  "/:id",
  authenticate,
  authorize("host"),
  updateProperty
);

// Delete a property belonging to host
router.delete(
  "/:id",
  authenticate,
  authorize("host"),
  deleteProperty
);

// ==========================================
// PUBLIC PROPERTY DETAILS
// ==========================================

// Retrieve one approved property
router.get("/:id", getPropertyById);

// Nearby hospitals, pharmacies, schools, and
// grocery stores for one approved property
router.get("/:id/nearby", getPropertyNearbyPlaces);

// Daily weather for a stay: the forecast, or
// last year's weather for dates further out
router.get("/:id/weather", getPropertyWeather);

// Whether dates can be booked, booked ranges,
// and recommended dates
router.get("/:id/availability", getPropertyAvailability);

module.exports = router;
