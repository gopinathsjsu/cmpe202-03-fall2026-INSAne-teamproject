// ==========================================
// SIGN IN WITH GOOGLE: VERIFY THE ID TOKEN
// The browser gets a signed ID token from Google.
// We check its signature, expiry and audience
// (our client ID) before trusting anything in it.
//
//   GOOGLE_CLIENT_ID  OAuth client ID from Google Cloud
//                     (same value as VITE_GOOGLE_CLIENT_ID)
// ==========================================

let client = null;

function isGoogleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID);
}

// Returns { sub, email, emailVerified, name } or throws.
async function verifyGoogleCredential(credential) {
  if (!client) {
    const { OAuth2Client } = require("google-auth-library");
    client = new OAuth2Client();
  }

  const ticket = await client.verifyIdToken({
    idToken: credential,
    audience: process.env.GOOGLE_CLIENT_ID,
  });

  const payload = ticket.getPayload() || {};

  return {
    sub: payload.sub,
    email: payload.email,
    emailVerified: payload.email_verified === true,
    name: payload.name || payload.given_name || "",
  };
}

module.exports = {
  isGoogleConfigured,
  verifyGoogleCredential,
};
