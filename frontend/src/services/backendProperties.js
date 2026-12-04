const API_URL = `${
  import.meta.env.VITE_API_URL || "http://localhost:5001"
}/api/properties`;

// ==========================================
// GET APPROVED PROPERTY BY ID
// ==========================================
export async function getBackendPropertyById(id) {
  let response;

  try {
    response = await fetch(
      `${API_URL}/${encodeURIComponent(id)}`
    );
  } catch {
    throw new Error(
      "Cannot connect to the backend. Make sure it is running on port 5001."
    );
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || "Failed to retrieve property."
    );
  }

  // Support a response wrapped in { property: ... }
  // or a direct property object.
  const property = data.property || data;

  if (!property || !property.id) {
    throw new Error("Invalid property data received.");
  }

  return property;
}

// ==========================================
// GET ALL APPROVED PROPERTIES
// Pass { latitude, longitude, radiusMiles }
// to get only nearby properties, nearest first,
// or { bounds: { north, south, east, west } }
// for the properties inside a map area.
// ==========================================
export async function getBackendProperties(nearby) {
  let response;

  let url = API_URL;

  if (nearby?.bounds) {
    const { north, south, east, west } = nearby.bounds;

    url = `${API_URL}?${new URLSearchParams({
      north: String(north),
      south: String(south),
      east: String(east),
      west: String(west),
    })}`;
  } else if (nearby) {
    url = `${API_URL}?${new URLSearchParams({
      lat: String(nearby.latitude),
      lng: String(nearby.longitude),
      radius: String(nearby.radiusMiles),
    })}`;
  }

  try {
    response = await fetch(url);
  } catch {
    throw new Error("Failed to connect to the backend.");
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || "Failed to retrieve properties."
    );
  }

  return Array.isArray(data)
    ? data
    : data.properties || [];
}

// ==========================================
// GET NEARBY PLACES FOR A PROPERTY
// Hospitals, pharmacies, schools, and grocery
// stores found automatically by the backend.
// Resolves to { status, places }.
// ==========================================
export async function getPropertyNearbyPlaces(id) {
  let response;

  try {
    response = await fetch(
      `${API_URL}/${encodeURIComponent(id)}/nearby`
    );
  } catch {
    throw new Error("Failed to connect to the backend.");
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || "Failed to retrieve nearby places."
    );
  }

  return {
    status: data.status || "ok",
    places: Array.isArray(data.places) ? data.places : [],
  };
}

// ==========================================
// GET WEATHER FOR A STAY
// Pass { start, end } as YYYY-MM-DD, or
// nothing for the next 7 days.
// ==========================================
export async function getPropertyWeather(id, stay) {
  let response;

  const query =
    stay?.start && stay?.end
      ? `?${new URLSearchParams({ start: stay.start, end: stay.end })}`
      : "";

  try {
    response = await fetch(
      `${API_URL}/${encodeURIComponent(id)}/weather${query}`
    );
  } catch {
    throw new Error("Failed to connect to the backend.");
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || "Failed to retrieve weather."
    );
  }

  return {
    status: data.status || "ok",
    kind: data.kind || null,
    days: Array.isArray(data.days) ? data.days : [],
  };
}

// ==========================================
// GET BOOKING AVAILABILITY FOR A PROPERTY
// Returns { check, suggestions, bookedRanges,
// availableFrom, availableTo, earliestCheckIn }.
// check is null until both dates are given.
// ==========================================
export async function getPropertyAvailability(
  id,
  { checkIn, checkOut, guests } = {}
) {
  const params = new URLSearchParams();

  if (checkIn) params.set("checkIn", checkIn);
  if (checkOut) params.set("checkOut", checkOut);
  if (guests) params.set("guests", String(guests));

  const query = params.toString();
  let response;

  try {
    response = await fetch(
      `${API_URL}/${encodeURIComponent(id)}/availability${
        query ? `?${query}` : ""
      }`
    );
  } catch {
    throw new Error("Cannot connect to check availability.");
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || "Failed to check availability."
    );
  }

  return data;
}
