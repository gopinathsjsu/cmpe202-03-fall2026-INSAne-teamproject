// ==========================================
// FILTER PROPERTIES BY NAME
// Returns the properties whose title contains
// the search text, ignoring case and extra
// spaces. Blank text returns every property.
// The original array is never changed.
// ==========================================

function normalize(text) {
  return String(text ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function filterByName(properties, query) {
  const list = Array.isArray(properties) ? properties : [];
  const search = normalize(query);

  if (!search) {
    return [...list];
  }

  return list.filter((property) =>
    normalize(property?.title).includes(search)
  );
}
