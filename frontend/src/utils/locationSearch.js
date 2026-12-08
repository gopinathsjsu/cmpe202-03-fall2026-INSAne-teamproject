// ==========================================
// HOME PAGE LOCATION SEARCH
// Matches what people actually type ("Cape May, NJ",
// "san jose california", "Cape May, NJ, USA") against
// a listing's title, city, state, ZIP and country.
// ==========================================
import { countryName } from "./countries.js";

export const US_STATES = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California",
  CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "District of Columbia",
  FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois",
  IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana",
  ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota",
  MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada",
  NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York",
  NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon",
  PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota",
  TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia",
  WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
  PR: "Puerto Rico",
};

const STATE_CODES = Object.fromEntries(
  Object.entries(US_STATES).map(([code, name]) => [name.toLowerCase(), code])
);

// Words that say nothing about where a listing is.
const IGNORED = new Set(["usa", "us", "u.s.", "u.s.a.", "united", "states", "america"]);

function words(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

// The search words, without country noise like "USA".
export function locationTerms(query) {
  return words(query).filter((word) => !IGNORED.has(word));
}

// Everything a listing can be found by, with the state
// both as a code and as a full name ("NJ" + "New Jersey").
function listingText(property) {
  // Some listings save the state as "New Jersey, USA".
  const state = String(property.state || "")
    .replace(/[,\s]*(usa|u\.s\.a?\.?|us|united states)\s*$/i, "")
    .trim();
  const code = state.length === 2 ? state.toUpperCase() : STATE_CODES[state.toLowerCase()];
  const stateName = code ? US_STATES[code] : "";

  return words(
    [
      property.title,
      property.city,
      state,
      code,
      stateName,
      property.zip_code,
      property.country,
      countryName(property.country),
    ]
      .filter(Boolean)
      .join(" ")
  );
}

// True when every search word is found in the listing.
// Short words (state codes like "ca") must match a whole
// word, so "ca" doesn't match "cabin"; longer words can
// match part of a word ("jose" matches "Sanjose").
export function listingMatchesLocation(property, query) {
  const terms = locationTerms(query);
  if (terms.length === 0) return true;

  const text = listingText(property);
  const joined = text.join(" ");

  return terms.every((term) =>
    term.length <= 2 ? text.includes(term) : joined.includes(term)
  );
}

// From a Google place like "123 Main St, San Jose, CA 95112, USA"
// keep just the city and state ("San Jose, CA") for text matching.
export function placeSearchText(formattedAddress) {
  const parts = String(formattedAddress || "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length <= 1) return parts.join(" ");

  // Drop the country, then any ZIP inside the state part.
  const withoutCountry = parts.slice(0, -1);
  const lastTwo = withoutCountry.slice(-2);

  return lastTwo
    .map((part) => part.replace(/\b\d{5}(-\d{4})?\b/g, "").trim())
    .filter(Boolean)
    .join(", ");
}
