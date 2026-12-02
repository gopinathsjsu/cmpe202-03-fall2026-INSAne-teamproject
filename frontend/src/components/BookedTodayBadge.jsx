import { Flame } from "lucide-react";

// ==========================================
// "BOOKED N TIMES TODAY" BADGE
// Shows how many confirmed bookings a listing
// received today (count comes from the API as
// `booked_today`). Hidden when there are none.
// ==========================================
export default function BookedTodayBadge({ count, className = "" }) {
  const value = Number(count);

  if (!Number.isFinite(value) || value <= 0) return null;

  return (
    <p
      className={`booked-today is-popular${
        className ? ` ${className}` : ""
      }`}
    >
      <Flame size={14} aria-hidden="true" />
      Booked {value} {value === 1 ? "time" : "times"} today
    </p>
  );
}
