const express = require("express");

const {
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
} = require("../controllers/adminController");

const {
  getPasswordResetRequests,
  approvePasswordReset,
  dismissPasswordReset
} = require("../controllers/passwordResetController");

const {
  authenticate,
  authorize
} = require("../middleware/authMiddleware");

const router = express.Router();

// All admin routes require authentication
// and the administrator role
router.use(authenticate);
router.use(authorize("admin"));

// Forgot-password requests waiting for approval
router.get("/password-resets", getPasswordResetRequests);
router.post("/password-resets/:id/approve", approvePasswordReset);
router.post("/password-resets/:id/dismiss", dismissPasswordReset);

// Analytics: totals, bookings per day, by ZIP code
router.get("/analytics", getAnalytics);

// Host accounts (owners for new listings)
router.get("/hosts", getHosts);

// View pending properties
router.get("/properties/pending", getPendingProperties);

// All properties, any status
router.get("/properties", getAllProperties);

// Create, edit, and delete any property
router.post("/properties", createPropertyAsAdmin);
router.put("/properties/:id", updatePropertyAsAdmin);
router.delete("/properties/:id", deletePropertyAsAdmin);

// Publish, hide, or send back to review
router.patch("/properties/:id/status", setPropertyStatus);

// Approve a property
router.patch("/properties/:id/approve", approveProperty);

// Reject a property
router.patch("/properties/:id/reject", rejectProperty);

module.exports = router;
