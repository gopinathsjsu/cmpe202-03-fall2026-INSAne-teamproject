// ==========================================
// COST RATING
// Turns a nightly price into a simple $ / $$ / $$$
// rating for listing cards.
//
//   under $100     $    Budget
//   $100 to $199   $$   Mid-range
//   $200 and up    $$$  Premium
//
// Returns null when the price is missing or invalid,
// so cards show nothing instead of a wrong rating.
// ==========================================

export const MID_RANGE_FROM = 100;
export const PREMIUM_FROM = 200;

export function getCostRating(price) {
  if (price === null || price === undefined || price === "") {
    return null;
  }

  const value = Number(price);

  if (!Number.isFinite(value) || value < 0) {
    return null;
  }

  if (value >= PREMIUM_FROM) {
    return { symbols: "$$$", label: "Premium" };
  }

  if (value >= MID_RANGE_FROM) {
    return { symbols: "$$", label: "Mid-range" };
  }

  return { symbols: "$", label: "Budget" };
}
