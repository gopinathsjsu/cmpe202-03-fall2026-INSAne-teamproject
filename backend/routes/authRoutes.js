
const express = require("express");

const {
  register,
  login,
  googleSignIn
} = require("../controllers/authController");

const {
  requestPasswordReset,
  checkResetToken,
  resetPassword
} = require("../controllers/passwordResetController");

const {
  authenticate,
  authorize
} = require("../middleware/authMiddleware");

const router = express.Router();

// Public endpoints
router.post("/register", register);
router.post("/login", login);
router.post("/google", googleSignIn);

// Forgot password (public)
router.post("/forgot-password", requestPasswordReset);
router.get("/reset-password/:token", checkResetToken);
router.post("/reset-password", resetPassword);

// Protected endpoint
router.get("/me", authenticate, (req, res) => {
  res.json({
    message: "Authenticated user",
    user: req.user
  });
});

// Temporary role authorization test
router.get(
  "/host-test",
  authenticate,
  authorize("host"),
  (req, res) => {
    res.json({
      message: "Host access granted"
    });
  }
);

module.exports = router;
