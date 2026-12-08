import { getAuthToken } from "./auth";

const BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5001";
const API_URL = `${BASE_URL}/api/admin`;
const PROPERTIES_URL = `${BASE_URL}/api/properties`;

// ==========================================
// AUTHENTICATED ADMIN REQUEST
// ==========================================
async function adminRequest(path, options = {}) {
  const token = getAuthToken();

  if (!token) {
    throw new Error("Please log in as an admin.");
  }

  let response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...options.headers,
      },
    });
  } catch {
    throw new Error(
      "Cannot connect to the backend."
    );
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || "Admin request failed."
    );
  }

  return data;
}

// ==========================================
// EXTRACT LIST OF PROPERTIES
// ==========================================
function extractProperties(data) {
  if (Array.isArray(data)) return data;

  const properties =
    data.properties ??
    data.pendingProperties ??
    data.listings;

  if (!Array.isArray(properties)) {
    throw new Error(
      "Unexpected property response from backend."
    );
  }

  return properties;
}

// ==========================================
// GET PENDING PROPERTIES
// ==========================================
export async function getPendingProperties() {
  const data = await adminRequest("/properties/pending");

  return extractProperties(data);
}

// ==========================================
// GET APPROVED PROPERTIES
// ==========================================
export async function getApprovedProperties() {
  let response;

  try {
    response = await fetch(PROPERTIES_URL);
  } catch {
    throw new Error(
      "Cannot connect to the backend."
    );
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || "Failed to retrieve approved properties."
    );
  }

  return extractProperties(data);
}

// ==========================================
// APPROVE PROPERTY
// ==========================================
export async function approveProperty(id) {
  return adminRequest(
    `/properties/${encodeURIComponent(id)}/approve`,
    { method: "PATCH" }
  );
}

// ==========================================
// REJECT PROPERTY
// ==========================================
export async function rejectProperty(id) {
  return adminRequest(
    `/properties/${encodeURIComponent(id)}/reject`,
    { method: "PATCH" }
  );
}

// ==========================================
// ANALYTICS (days = 30, 60, or 90)
// ==========================================
export async function getAdminAnalytics(days = 30) {
  return adminRequest(`/analytics?days=${encodeURIComponent(days)}`);
}

// ==========================================
// ALL PROPERTIES (any status)
// ==========================================
export async function getAllAdminProperties() {
  const data = await adminRequest("/properties");

  return extractProperties(data);
}

// ==========================================
// HOST ACCOUNTS (owners for new listings)
// ==========================================
export async function getHosts() {
  const data = await adminRequest("/hosts");

  return Array.isArray(data.hosts) ? data.hosts : [];
}

// ==========================================
// CREATE / UPDATE / DELETE ANY PROPERTY
// ==========================================
export async function createAdminProperty(listing) {
  return adminRequest("/properties", {
    method: "POST",
    body: JSON.stringify(listing),
  });
}

export async function updateAdminProperty(id, listing) {
  return adminRequest(`/properties/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(listing),
  });
}

export async function deleteAdminProperty(id) {
  return adminRequest(`/properties/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

// ==========================================
// PUBLISH, HIDE, OR SEND BACK TO REVIEW
// ==========================================
export async function setAdminPropertyStatus(id, status) {
  return adminRequest(
    `/properties/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
}

// ==========================================
// FORGOT-PASSWORD REQUESTS
// ==========================================
export async function getPasswordResets() {
  const data = await adminRequest("/password-resets");

  return {
    requests: Array.isArray(data.requests) ? data.requests : [],
    emailEnabled: Boolean(data.emailEnabled),
  };
}

// Returns { resetPath, expiresAt, user }. The link is
// only shown once; the server keeps just its hash.
export async function approvePasswordReset(id) {
  return adminRequest(
    `/password-resets/${encodeURIComponent(id)}/approve`,
    { method: "POST" }
  );
}

export async function dismissPasswordReset(id) {
  return adminRequest(
    `/password-resets/${encodeURIComponent(id)}/dismiss`,
    { method: "POST" }
  );
}
