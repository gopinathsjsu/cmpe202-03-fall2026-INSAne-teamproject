// ==========================================
// SIMPLE TEXT SEARCH HELPERS
// ==========================================

// Lowercases and trims a search term.
export function normalizeSearch(value) {
  return String(value || "").trim().toLowerCase();
}

// True when every word of the term appears in
// at least one of the given fields.
export function matchesSearch(term, fields) {
  const query = normalizeSearch(term);

  if (!query) return true;

  const haystack = fields
    .filter((field) => field !== null && field !== undefined)
    .map((field) => String(field).toLowerCase())
    .join(" ");

  return query
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}
