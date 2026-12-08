
const jwt = require("jsonwebtoken");
const { pool } = require("../config/db");

// Verify the user's JWT token
const authenticate = async (req, res, next) => {
  try {
    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Authentication token required"
      });
    }

    const token = authorization.slice(7).trim();

    if (!token) {
      return res.status(401).json({
        message: "Authentication token required"
      });
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET,
      { algorithms: ["HS256"] }
    );

    // Look up the current user instead of trusting a role
    // stored in an older token.
    const result = await pool.query(
      `SELECT id, name, email, role, password_changed_at
       FROM users WHERE id = $1`,
      [decoded.userId]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        message: "User no longer exists"
      });
    }

    const { password_changed_at: changedAt, ...user } = result.rows[0];

    // Sessions started before a password reset are signed out.
    if (
      changedAt &&
      typeof decoded.iat === "number" &&
      decoded.iat < Math.floor(new Date(changedAt).getTime() / 1000)
    ) {
      return res.status(401).json({
        message: "Your password was changed. Please log in again."
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError" ||
      error.name === "NotBeforeError"
    ) {
      return res.status(401).json({
        message: "Invalid or expired token"
      });
    }

    console.error("Authentication error:", error.message);

    return res.status(500).json({
      message: "Authentication failed"
    });
  }
};

// Restrict endpoints to authorized roles
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        message: "Authentication required"
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: "Access denied"
      });
    }

    next();
  };
};

module.exports = { authenticate, authorize };
