// ==========================================
// FORGOT PASSWORD (public endpoints)
// ==========================================
const BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5001";
const API_URL = `${BASE_URL}/api/auth`;

async function request(path, options = {}) {
  let response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });
  } catch {
    throw new Error("Cannot connect to the server. Please try again.");
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong. Please try again.");
  }

  return data;
}

// Returns { message, delivery: "email" | "admin" }.
export function requestPasswordReset(email) {
  return request("/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

// Returns { valid, email (masked), expiresAt }, or throws
// if the link is invalid, used, or expired.
export function checkResetLink(token) {
  return request(`/reset-password/${encodeURIComponent(token)}`);
}

export function resetPassword(token, password) {
  return request("/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });
}
