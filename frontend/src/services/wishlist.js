import { useEffect, useSyncExternalStore } from "react";

const API_URL = `${
  import.meta.env.VITE_API_URL || "http://localhost:5001"
}/api/wishlist`;

// ==========================================
// HELPER: AUTHENTICATED API REQUEST
// ==========================================
async function wishlistRequest(endpoint, token, options = {}) {
  if (!token) {
    throw new Error("Please log in to use your wishlist.");
  }

  let response;

  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    });
  } catch {
    throw new Error("Cannot connect to the server.");
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("Your session has expired. Please log in again.");
    }

    throw new Error(data.message || "Wishlist request failed.");
  }

  return data;
}

// ==========================================
// SHARED WISHLIST STORE
// One copy of "which properties are saved" for the
// whole app, so every heart button stays in sync.
// ==========================================
let state = {
  token: null,
  status: "idle", // idle | loading | ready | error
  properties: [],
  ids: new Set(),
  error: "",
};

let pendingLoad = null;
const listeners = new Set();

function setState(patch) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return state;
}

function idsOf(properties) {
  return new Set(properties.map((property) => String(property.id)));
}

// Load the wishlist once per login (or again with force).
export function loadWishlist(token, { force = false } = {}) {
  if (!token) {
    if (state.token !== null) {
      setState({
        token: null,
        status: "idle",
        properties: [],
        ids: new Set(),
        error: "",
      });
    }
    return Promise.resolve([]);
  }

  const sameUser = state.token === token;

  if (sameUser && !force) {
    if (state.status === "ready") return Promise.resolve(state.properties);
    if (pendingLoad) return pendingLoad;
  }

  setState({
    token,
    status: "loading",
    error: "",
    ...(sameUser ? {} : { properties: [], ids: new Set() }),
  });

  const load = wishlistRequest("", token)
    .then((data) => {
      const properties = Array.isArray(data.properties)
        ? data.properties
        : [];

      if (state.token === token) {
        setState({
          status: "ready",
          properties,
          ids: idsOf(properties),
        });
      }

      return properties;
    })
    .catch((error) => {
      if (state.token === token) {
        setState({ status: "error", error: error.message });
      }
      throw error;
    })
    .finally(() => {
      if (pendingLoad === load) pendingLoad = null;
    });

  pendingLoad = load;
  return load;
}

// Save or unsave. Updates the UI immediately and rolls
// back if the server rejects the change.
export async function toggleWishlist(property, token) {
  const id = String(property.id);
  const wasSaved = state.ids.has(id);
  const before = { properties: state.properties, ids: state.ids };

  const properties = wasSaved
    ? state.properties.filter((item) => String(item.id) !== id)
    : [{ ...property, saved_at: new Date().toISOString() }, ...state.properties];

  setState({ properties, ids: idsOf(properties) });

  try {
    await wishlistRequest(`/${encodeURIComponent(id)}`, token, {
      method: wasSaved ? "DELETE" : "PUT",
    });

    return !wasSaved;
  } catch (error) {
    if (state.token === token) setState(before);
    throw error;
  }
}

// ==========================================
// REACT HOOK
// Pass the auth token for customers, or null for
// anyone else (the wishlist is customer-only).
// ==========================================
export function useWishlist(token) {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot);

  useEffect(() => {
    loadWishlist(token).catch(() => {});
  }, [token]);

  return {
    ...snapshot,
    isSaved: (propertyId) => snapshot.ids.has(String(propertyId)),
  };
}
