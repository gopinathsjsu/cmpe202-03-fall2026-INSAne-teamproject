const bcrypt = require("bcrypt");
const { pool } = require("../config/db");
const {
  RESET_TTL_MINUTES,
  REQUEST_COOLDOWN_MINUTES,
  createResetToken,
  hashResetToken,
  isWellFormedToken,
  validateNewPassword,
  maskEmail,
  resetPath,
} = require("../services/passwordResetService");
const {
  getAppUrl,
  isEmailConfigured,
  sendPasswordResetEmail,
} = require("../services/emailService");

// The same answer whether or not the email has an
// account, so the form can't be used to find accounts.
function requestReceived() {
  const emailed = isEmailConfigured();

  return {
    message: emailed
      ? "If an account exists for that email, we've sent a link to reset your password. It works for 1 hour."
      : "If an account exists for that email, our team will review your request and send you a reset link.",
    delivery: emailed ? "email" : "admin",
  };
}

const INVALID_LINK =
  "This reset link is invalid or has expired. Request a new one.";

// ==========================================
// POST /api/auth/forgot-password
// PUBLIC: START A PASSWORD RESET
// ==========================================
const requestPasswordReset = async (req, res) => {
  try {
    const { email } = req.body || {};

    if (
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      email.length > 254
    ) {
      return res.status(400).json({
        message: "Enter a valid email address.",
      });
    }

    const userResult = await pool.query(
      "SELECT id, name, email FROM users WHERE LOWER(email) = $1",
      [email.trim().toLowerCase()]
    );

    const user = userResult.rows[0];

    if (!user) {
      return res.status(200).json(requestReceived());
    }

    // One open request at a time, so the form can't be
    // used to flood someone's inbox or the admin queue.
    const recent = await pool.query(
      `SELECT id
       FROM password_reset_requests
       WHERE user_id = $1
         AND status IN ('pending', 'emailed', 'approved')
         AND requested_at > NOW() - make_interval(mins => $2)
       LIMIT 1`,
      [user.id, REQUEST_COOLDOWN_MINUTES]
    );

    if (recent.rows.length > 0) {
      return res.status(200).json(requestReceived());
    }

    // Older open requests are replaced by this one.
    await pool.query(
      `UPDATE password_reset_requests
       SET status = 'expired', resolved_at = NOW()
       WHERE user_id = $1
         AND status IN ('pending', 'emailed', 'approved')`,
      [user.id]
    );

    if (isEmailConfigured()) {
      const { token, tokenHash } = createResetToken();

      const inserted = await pool.query(
        `INSERT INTO password_reset_requests (
           user_id, status, token_hash, expires_at
         )
         VALUES ($1, 'emailed', $2, NOW() + make_interval(mins => $3))
         RETURNING id`,
        [user.id, tokenHash, RESET_TTL_MINUTES]
      );

      try {
        await sendPasswordResetEmail({
          to: user.email,
          name: user.name,
          link: `${getAppUrl()}${resetPath(token)}`,
          minutes: RESET_TTL_MINUTES,
        });
      } catch (error) {
        // Email failed: hand the request to an admin instead.
        console.error("Password reset email failed:", error.message);

        await pool.query(
          `UPDATE password_reset_requests
           SET status = 'pending', token_hash = NULL, expires_at = NULL
           WHERE id = $1`,
          [inserted.rows[0].id]
        );
      }
    } else {
      await pool.query(
        `INSERT INTO password_reset_requests (user_id, status)
         VALUES ($1, 'pending')`,
        [user.id]
      );
    }

    return res.status(200).json(requestReceived());
  } catch (error) {
    console.error("Forgot password error:", error.message);

    return res.status(500).json({
      message: "Couldn't start a password reset. Please try again.",
    });
  }
};

// ==========================================
// GET /api/auth/reset-password/:token
// PUBLIC: CHECK A RESET LINK BEFORE SHOWING THE FORM
// ==========================================
const checkResetToken = async (req, res) => {
  try {
    const { token } = req.params;

    if (!isWellFormedToken(token)) {
      return res.status(400).json({ message: INVALID_LINK });
    }

    const result = await pool.query(
      `SELECT u.email, r.expires_at
       FROM password_reset_requests r
       JOIN users u ON u.id = r.user_id
       WHERE r.token_hash = $1
         AND r.status IN ('emailed', 'approved')
         AND r.expires_at > NOW()`,
      [hashResetToken(token)]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({ message: INVALID_LINK });
    }

    return res.status(200).json({
      valid: true,
      email: maskEmail(result.rows[0].email),
      expiresAt: result.rows[0].expires_at,
    });
  } catch (error) {
    console.error("Check reset link error:", error.message);

    return res.status(500).json({
      message: "Couldn't check the reset link. Please try again.",
    });
  }
};

// ==========================================
// POST /api/auth/reset-password
// PUBLIC: SET A NEW PASSWORD WITH A RESET LINK
// ==========================================
const resetPassword = async (req, res) => {
  const { token, password } = req.body || {};

  if (!isWellFormedToken(token)) {
    return res.status(400).json({ message: INVALID_LINK });
  }

  const passwordError = validateNewPassword(password);

  if (passwordError) {
    return res.status(400).json({ message: passwordError });
  }

  let client;

  try {
    // Hash before taking the row lock.
    const passwordHash = await bcrypt.hash(password, 12);

    client = await pool.connect();
    await client.query("BEGIN");

    const found = await client.query(
      `SELECT id, user_id
       FROM password_reset_requests
       WHERE token_hash = $1
         AND status IN ('emailed', 'approved')
         AND expires_at > NOW()
       FOR UPDATE`,
      [hashResetToken(token)]
    );

    if (found.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: INVALID_LINK });
    }

    const { id, user_id: userId } = found.rows[0];

    // Changing password_changed_at signs out every
    // session that was started before the reset.
    await client.query(
      `UPDATE users
       SET password_hash = $1, password_changed_at = NOW()
       WHERE id = $2`,
      [passwordHash, userId]
    );

    await client.query(
      `UPDATE password_reset_requests
       SET status = 'used', resolved_at = NOW()
       WHERE id = $1`,
      [id]
    );

    await client.query(
      `UPDATE password_reset_requests
       SET status = 'expired', resolved_at = NOW()
       WHERE user_id = $1
         AND id <> $2
         AND status IN ('pending', 'emailed', 'approved')`,
      [userId, id]
    );

    await client.query("COMMIT");

    return res.status(200).json({
      message: "Your password has been changed. Log in with your new password.",
    });
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    console.error("Reset password error:", error.message);

    return res.status(500).json({
      message: "Couldn't change your password. Please try again.",
    });
  } finally {
    if (client) client.release();
  }
};

// ==========================================
// GET /api/admin/password-resets
// ADMIN: REQUESTS WAITING FOR APPROVAL
// ==========================================
const getPasswordResetRequests = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT r.id, r.requested_at,
              u.id AS user_id, u.name, u.email, u.role
       FROM password_reset_requests r
       JOIN users u ON u.id = r.user_id
       WHERE r.status = 'pending'
       ORDER BY r.requested_at ASC, r.id ASC`
    );

    return res.status(200).json({
      requests: result.rows,
      emailEnabled: isEmailConfigured(),
    });
  } catch (error) {
    console.error("Get password resets error:", error.message);

    return res.status(500).json({
      message: "Failed to load password reset requests",
    });
  }
};

const validId = (id) => /^[1-9]\d*$/.test(String(id));

// ==========================================
// POST /api/admin/password-resets/:id/approve
// ADMIN: CREATE A ONE-TIME RESET LINK
// The link is returned once; only its hash is kept.
// ==========================================
const approvePasswordReset = async (req, res) => {
  try {
    const { id } = req.params;

    if (!validId(id)) {
      return res.status(400).json({ message: "Invalid request ID" });
    }

    const { token, tokenHash } = createResetToken();

    const result = await pool.query(
      `UPDATE password_reset_requests r
       SET status = 'approved',
           token_hash = $2,
           expires_at = NOW() + make_interval(mins => $3),
           resolved_at = NOW(),
           resolved_by = $4
       FROM users u
       WHERE r.id = $1
         AND r.status = 'pending'
         AND u.id = r.user_id
       RETURNING r.id, r.expires_at, u.name, u.email`,
      [id, tokenHash, RESET_TTL_MINUTES, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Request not found or already handled",
      });
    }

    const row = result.rows[0];

    return res.status(200).json({
      message: "Reset link created",
      resetPath: resetPath(token),
      expiresAt: row.expires_at,
      user: { name: row.name, email: row.email },
    });
  } catch (error) {
    console.error("Approve password reset error:", error.message);

    return res.status(500).json({
      message: "Failed to create the reset link",
    });
  }
};

// ==========================================
// POST /api/admin/password-resets/:id/dismiss
// ADMIN: DECLINE A REQUEST
// ==========================================
const dismissPasswordReset = async (req, res) => {
  try {
    const { id } = req.params;

    if (!validId(id)) {
      return res.status(400).json({ message: "Invalid request ID" });
    }

    const result = await pool.query(
      `UPDATE password_reset_requests
       SET status = 'dismissed', resolved_at = NOW(), resolved_by = $2
       WHERE id = $1 AND status = 'pending'
       RETURNING id`,
      [id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Request not found or already handled",
      });
    }

    return res.status(200).json({ message: "Request dismissed" });
  } catch (error) {
    console.error("Dismiss password reset error:", error.message);

    return res.status(500).json({
      message: "Failed to dismiss the request",
    });
  }
};

module.exports = {
  requestPasswordReset,
  checkResetToken,
  resetPassword,
  getPasswordResetRequests,
  approvePasswordReset,
  dismissPasswordReset,
};
