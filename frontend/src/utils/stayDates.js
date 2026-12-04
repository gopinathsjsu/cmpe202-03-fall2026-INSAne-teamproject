// ==========================================
// STAY DATE FORMATTING
// Dates are YYYY-MM-DD strings, shown in UTC so
// they never shift a day in the viewer's timezone.
// ==========================================

function toDate(iso) {
  return new Date(`${iso}T00:00:00Z`);
}

// "2026-12-10" -> "Dec 10"
export function formatShortDate(iso) {
  if (!iso) return "";

  return toDate(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

// "2026-12-10" -> "Dec 10, 2026"
export function formatLongDate(iso) {
  if (!iso) return "";

  return toDate(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

// "Dec 10 – Dec 12" (adds years when the range
// crosses into another year)
export function formatStayRange(checkIn, checkOut) {
  if (!checkIn || !checkOut) return "";

  if (checkIn.slice(0, 4) !== checkOut.slice(0, 4)) {
    return `${formatLongDate(checkIn)} – ${formatLongDate(checkOut)}`;
  }

  return `${formatShortDate(checkIn)} – ${formatShortDate(checkOut)}`;
}

export function nightsLabel(nights) {
  return `${nights} ${nights === 1 ? "night" : "nights"}`;
}
