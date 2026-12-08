// ==========================================
// HOST RESERVATIONS
// A host can cancel a confirmed reservation until the
// stay starts. Dates are YYYY-MM-DD strings, so they
// compare correctly as text. This mirrors the rule
// customers follow and the backend enforces.
// ==========================================

export function canHostCancel(booking, today) {
  if (!booking || booking.status !== "confirmed") return false;

  const checkIn = String(booking.check_in ?? booking.checkIn ?? "").slice(0, 10);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkIn)) return false;

  return checkIn >= today;
}
