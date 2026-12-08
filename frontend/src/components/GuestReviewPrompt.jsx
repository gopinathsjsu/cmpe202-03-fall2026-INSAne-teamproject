import { useEffect, useState } from "react";
import { PenLine, CheckCircle2 } from "lucide-react";

import ReviewForm from "./ReviewForm";
import { getMyBookings } from "../services/bookings";
import { getMyReviews } from "../services/reviews";
import { formatStayRange } from "../utils/stayDates";

// ==========================================
// "WRITE A REVIEW" ON THE PROPERTY PAGE
// Shown to a signed-in guest who has a confirmed
// booking here that they haven't reviewed yet.
// Each booking can be reviewed once.
// ==========================================
export default function GuestReviewPrompt({ propertyId, user, token, onReviewed }) {
  const isGuest = user?.role === "customer" && Boolean(token);
  const [state, setState] = useState({ loading: isGuest, eligible: [], reviewedCount: 0 });
  const [open, setOpen] = useState(false);
  const [bookingId, setBookingId] = useState("");
  const [thanks, setThanks] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!isGuest) return undefined;
    let active = true;

    Promise.all([getMyBookings(), getMyReviews(token)])
      .then(([bookings, reviewData]) => {
        if (!active) return;

        const reviews = Array.isArray(reviewData?.reviews) ? reviewData.reviews : [];
        const reviewedIds = new Set(reviews.map((review) => String(review.booking_id)));

        const here = bookings.filter(
          (booking) =>
            String(booking.property_id) === String(propertyId) &&
            booking.status === "confirmed"
        );

        // Most recent stay first.
        const eligible = here
          .filter((booking) => !reviewedIds.has(String(booking.id)))
          .sort((a, b) => String(b.check_in).localeCompare(String(a.check_in)));

        setState({
          loading: false,
          eligible,
          reviewedCount: here.length - eligible.length,
        });
        setBookingId((current) =>
          eligible.some((booking) => String(booking.id) === current)
            ? current
            : eligible[0]
              ? String(eligible[0].id)
              : ""
        );
      })
      .catch(() => active && setState({ loading: false, eligible: [], reviewedCount: 0 }));

    return () => {
      active = false;
    };
  }, [isGuest, propertyId, token, refresh]);

  if (!isGuest || state.loading) return null;

  if (thanks || (state.eligible.length === 0 && state.reviewedCount > 0)) {
    return (
      <div className="pd-review-prompt is-done" role="status">
        <CheckCircle2 size={20} aria-hidden="true" />
        <p>
          <strong>Thanks for your review!</strong> It helps other guests choose
          where to stay.
        </p>
      </div>
    );
  }

  if (state.eligible.length === 0) return null;

  const selected =
    state.eligible.find((booking) => String(booking.id) === bookingId) ||
    state.eligible[0];
  const range = (booking) =>
    formatStayRange(String(booking.check_in).slice(0, 10), String(booking.check_out).slice(0, 10));

  if (!open) {
    return (
      <div className="pd-review-prompt">
        <div>
          <strong>You booked this place</strong>
          <span>Your stay: {range(selected)}. Share your experience with other guests.</span>
        </div>
        <button type="button" className="pd-review-btn" onClick={() => setOpen(true)}>
          <PenLine size={16} aria-hidden="true" />
          Write a review
        </button>
      </div>
    );
  }

  return (
    <div className="pd-review-compose">
      {state.eligible.length > 1 && (
        <label className="pd-review-booking">
          Which stay are you reviewing?
          <select value={String(selected.id)} onChange={(event) => setBookingId(event.target.value)}>
            {state.eligible.map((booking) => (
              <option key={booking.id} value={String(booking.id)}>
                {range(booking)}
              </option>
            ))}
          </select>
        </label>
      )}

      <ReviewForm
        key={selected.id}
        bookingId={String(selected.id)}
        token={token}
        onSubmitted={() => {
          setOpen(false);
          // Thank the guest unless another booking is still waiting.
          if (state.eligible.length === 1) setThanks(true);
          setRefresh((value) => value + 1);
          onReviewed?.();
        }}
      />

      <button type="button" className="pd-review-cancel" onClick={() => setOpen(false)}>
        Cancel
      </button>
    </div>
  );
}
