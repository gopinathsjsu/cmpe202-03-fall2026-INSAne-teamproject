// ==========================================
// SORT PROPERTIES
// Returns a new, sorted list of properties.
// The original array is never changed.
//
// Sort keys:
//   "price-asc"   cheapest first
//   "price-desc"  most expensive first
//   anything else keeps the order from the API
//
// Listings with no usable price go last.
// ==========================================

export const SORT_OPTIONS = [
  { value: "default", label: "Default order" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
];

function priceOf(property) {
  const raw = property?.price_per_night;

  // Number(null) and Number("") are 0, which would
  // make a missing price look free.
  if (raw === null || raw === undefined || raw === "") {
    return null;
  }

  const value = Number(raw);

  return Number.isFinite(value) && value >= 0 ? value : null;
}

export function sortProperties(properties, sortKey) {
  const list = Array.isArray(properties) ? [...properties] : [];

  if (sortKey !== "price-asc" && sortKey !== "price-desc") {
    return list;
  }

  const direction = sortKey === "price-asc" ? 1 : -1;

  // Array.prototype.sort is stable, so equal prices
  // keep their original order.
  return list.sort((a, b) => {
    const priceA = priceOf(a);
    const priceB = priceOf(b);

    if (priceA === null && priceB === null) return 0;
    if (priceA === null) return 1;
    if (priceB === null) return -1;

    return (priceA - priceB) * direction;
  });
}
