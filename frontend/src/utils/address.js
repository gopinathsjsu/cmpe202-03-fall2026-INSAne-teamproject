// ==========================================
// ADDRESS RULES AND DISPLAY
// The same rules as the backend's
// validatePropertyBody:
//   US:     state required, ZIP 5 digits
//   others: state optional, postal code 2-10
//           letters, digits, spaces, or dashes
// ==========================================

import { DEFAULT_COUNTRY, countryName } from "./countries.js";

export const isUnitedStates = (country) =>
  !country || String(country).trim().toUpperCase() === DEFAULT_COUNTRY;

// Labels for the state and postal code fields.
export function addressLabels(country) {
  return isUnitedStates(country)
    ? { state: "State", zipCode: "ZIP Code" }
    : { state: "State / Province (optional)", zipCode: "Postal Code (optional)" };
}

// Returns an error message, or null when valid.
export function validateAddress({ city, state, zipCode, country }) {
  const us = isUnitedStates(country);
  const zip = String(zipCode || "").trim();

  if (!String(city || "").trim()) {
    return "City is required.";
  }

  if (us && !String(state || "").trim()) {
    return "State is required for US listings.";
  }

  if (zip && us && !/^\d{5}$/.test(zip)) {
    return "Please enter a valid 5-digit ZIP code.";
  }

  if (zip && !us && !/^[A-Za-z0-9][A-Za-z0-9 -]{0,8}[A-Za-z0-9]$/.test(zip)) {
    return "Postal code must be 2 to 10 letters, digits, spaces, or dashes.";
  }

  return null;
}

// "San Jose, CA 95192" for the US (as before),
// "Kyoto, Japan" or "Paris, Île-de-France, France"
// elsewhere. withZip adds the postal code.
export function formatLocation(listing, { withZip = false } = {}) {
  const city = listing?.city || "";
  const state = listing?.state || "";
  const zip = listing?.zip_code || listing?.zipCode || "";

  if (isUnitedStates(listing?.country)) {
    const place = [city, state].filter(Boolean).join(", ");
    return withZip && zip ? `${place} ${zip}` : place;
  }

  // Skip the region when it repeats the city
  // ("Kyoto, Kyoto, Japan" -> "Kyoto, Japan").
  const region = state.trim().toLowerCase() === city.trim().toLowerCase() ? "" : state;
  const parts = [city, region, countryName(listing.country)].filter(Boolean);
  const place = parts.join(", ");

  return withZip && zip ? `${place} ${zip}` : place;
}
