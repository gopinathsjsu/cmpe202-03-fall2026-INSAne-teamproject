const crypto = require("crypto");

// ==========================================
// PASSWORD RESET HELPERS (no database)
// ==========================================

// Reset links work for one hour.
const RESET_TTL_MINUTES = 60;

// A user can't start a new request more than
// once every 15 minutes while one is open.
const REQUEST_COOLDOWN_MINUTES = 15;

const MIN_PASSWORD_LENGTH = 8;
// bcrypt only uses the first 72 bytes.
const MAX_PASSWORD_BYTES = 72;

// 32 random bytes, safe to put in a URL.
function createResetToken() {
  const token = crypto.randomBytes(32).toString("base64url");
  return { token, tokenHash: hashResetToken(token) };
}

function hashResetToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

// Tokens are 43 URL-safe characters.
function isWellFormedToken(token) {
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
}

// Returns an error message, or null when the password is fine.
function validateNewPassword(password) {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }

  if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
    return "Password is too long. Use 72 characters or fewer.";
  }

  return null;
}

// "alice@example.com" -> "a••••@example.com"
function maskEmail(email) {
  const [name, domain] = String(email).split("@");
  if (!domain) return "your account";
  return `${name.slice(0, 1)}${"•".repeat(Math.max(name.length - 1, 1))}@${domain}`;
}

function resetPath(token) {
  return `/reset-password?token=${encodeURIComponent(token)}`;
}

module.exports = {
  RESET_TTL_MINUTES,
  REQUEST_COOLDOWN_MINUTES,
  MIN_PASSWORD_LENGTH,
  createResetToken,
  hashResetToken,
  isWellFormedToken,
  validateNewPassword,
  maskEmail,
  resetPath,
};
