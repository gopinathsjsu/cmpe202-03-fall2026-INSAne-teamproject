const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { pool } = require("../config/db");
const {
  isGoogleConfigured,
  verifyGoogleCredential
} = require("../services/googleAuthService");

// ==========================================
// SESSION RESPONSE (shared by password and Google login)
// ==========================================
function sessionResponse(user, message = "Login successful") {
  const token = jwt.sign(
    {
      userId: user.id,
      role: user.role
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "2h"
    }
  );

  return {
    message,
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  };
}

// ==========================================
// REGISTER USER
// POST /api/auth/register
// ==========================================
const register = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      role = "customer"
    } = req.body || {};

    // ======================================
    // VALIDATE NAME, EMAIL, PASSWORD
    // ======================================
    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      password.length < 8
    ) {
      return res.status(400).json({
        message:
          "Provide a name, email, and password of at least 8 characters."
      });
    }

    // ======================================
    // VALIDATE REGISTRATION ROLE
    // ======================================
    const allowedRoles = ["customer", "host"];

    if (
      typeof role !== "string" ||
      !allowedRoles.includes(role)
    ) {
      return res.status(400).json({
        message:
          "Invalid role. You can only register as a customer or host."
      });
    }

    // ======================================
    // NORMALIZE EMAIL
    // ======================================
    const normalizedEmail = email.trim().toLowerCase();

    // ======================================
    // CHECK EXISTING ACCOUNT
    // ======================================
    const existing = await pool.query(
      "SELECT id FROM users WHERE LOWER(email) = $1",
      [normalizedEmail]
    );

    if (existing.rows.length > 0) {
      return res.status(409).json({
        message: "Email already registered"
      });
    }

    // ======================================
    // HASH PASSWORD
    // ======================================
    const passwordHash = await bcrypt.hash(
      password,
      12
    );

    // ======================================
    // CREATE CUSTOMER OR HOST ACCOUNT
    // ======================================
    const result = await pool.query(
      `INSERT INTO users (
        name,
        email,
        password_hash,
        role
      )
      VALUES ($1, $2, $3, $4)
      RETURNING id, name, email, role`,
      [
        name.trim(),
        normalizedEmail,
        passwordHash,
        role
      ]
    );

    return res.status(201).json({
      message: "Registration successful",
      user: result.rows[0]
    });

  } catch (error) {
    console.error("Registration error:", error.message);

    if (error.code === "23505") {
      return res.status(409).json({
        message: "Email already registered"
      });
    }

    return res.status(500).json({
      message: "Registration failed"
    });
  }
};

// ==========================================
// LOGIN USER
// POST /api/auth/login
// ==========================================
const login = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    // ======================================
    // VALIDATE LOGIN INPUT
    // ======================================
    if (
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        message: "Email and password are required"
      });
    }

    // ======================================
    // FIND USER
    // ======================================
    const result = await pool.query(
      "SELECT * FROM users WHERE LOWER(email) = $1",
      [email.trim().toLowerCase()]
    );

    const user = result.rows[0];

    // Accounts created with Google have no password yet.
    if (user && !user.password_hash) {
      return res.status(401).json({
        message:
          "This account uses Google sign-in. Use Continue with Google, or set a password with Forgot password."
      });
    }

    // ======================================
    // VERIFY PASSWORD
    // ======================================
    if (
      !user ||
      !(await bcrypt.compare(
        password,
        user.password_hash
      ))
    ) {
      return res.status(401).json({
        message: "Invalid email or password"
      });
    }

    // ======================================
    // GENERATE JWT AND RETURN SESSION
    // ======================================
    return res.status(200).json(sessionResponse(user));

  } catch (error) {
    console.error("Login error:", error.message);

    return res.status(500).json({
      message: "Login failed"
    });
  }
};

// ==========================================
// SIGN IN WITH GOOGLE
// POST /api/auth/google  { credential, role? }
//
// 1. Known Google account  -> log in.
// 2. Email already registered -> link Google, log in.
//    (Admins must use their password.)
// 3. New person -> ask guest or host (needsRole),
//    then create the account on the second call.
// ==========================================
const SIGNUP_ROLES = ["customer", "host"];

const googleSignIn = async (req, res) => {
  try {
    if (!isGoogleConfigured()) {
      return res.status(503).json({
        message: "Google sign-in isn't set up on this server."
      });
    }

    const { credential, role } = req.body || {};

    if (typeof credential !== "string" || credential.length > 4096) {
      return res.status(400).json({
        message: "Google sign-in failed. Please try again."
      });
    }

    if (role !== undefined && !SIGNUP_ROLES.includes(role)) {
      return res.status(400).json({
        message: "Choose guest or host."
      });
    }

    // ======================================
    // VERIFY THE GOOGLE ID TOKEN
    // ======================================
    let google;

    try {
      google = await verifyGoogleCredential(credential);
    } catch (error) {
      console.error("Google token rejected:", error.message);
      return res.status(401).json({
        message: "Google sign-in failed or expired. Please try again."
      });
    }

    if (!google.sub || !google.email || !google.emailVerified) {
      return res.status(401).json({
        message: "Your Google account's email isn't verified."
      });
    }

    const email = google.email.trim().toLowerCase();

    // ======================================
    // 1. KNOWN GOOGLE ACCOUNT
    // ======================================
    const byGoogle = await pool.query(
      "SELECT id, name, email, role FROM users WHERE google_sub = $1",
      [google.sub]
    );

    if (byGoogle.rows.length > 0) {
      return res.status(200).json(sessionResponse(byGoogle.rows[0]));
    }

    // ======================================
    // 2. EXISTING ACCOUNT WITH THIS EMAIL
    // ======================================
    const byEmail = await pool.query(
      `SELECT id, name, email, role, google_sub
       FROM users WHERE LOWER(email) = $1`,
      [email]
    );

    const existing = byEmail.rows[0];

    if (existing) {
      if (existing.role === "admin") {
        return res.status(403).json({
          message: "Admin accounts sign in with email and password."
        });
      }

      if (existing.google_sub && existing.google_sub !== google.sub) {
        return res.status(409).json({
          message:
            "This email is linked to a different Google account. Log in with your password."
        });
      }

      await pool.query(
        "UPDATE users SET google_sub = $1 WHERE id = $2 AND google_sub IS NULL",
        [google.sub, existing.id]
      );

      return res.status(200).json(sessionResponse(existing));
    }

    // ======================================
    // 3. NEW ACCOUNT: ASK GUEST OR HOST FIRST
    // ======================================
    if (!role) {
      return res.status(200).json({
        needsRole: true,
        name: google.name,
        email
      });
    }

    const name = (google.name || email.split("@")[0]).trim().slice(0, 100);

    const created = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, google_sub)
       VALUES ($1, $2, NULL, $3, $4)
       RETURNING id, name, email, role`,
      [name, email, role, google.sub]
    );

    return res
      .status(201)
      .json(sessionResponse(created.rows[0], "Account created"));

  } catch (error) {
    // Two tabs creating the same account at once.
    if (error.code === "23505") {
      return res.status(409).json({
        message: "That account already exists. Try Continue with Google again."
      });
    }

    console.error("Google sign-in error:", error.message);

    return res.status(500).json({
      message: "Google sign-in failed. Please try again."
    });
  }
};

module.exports = {
  register,
  login,
  googleSignIn
};
