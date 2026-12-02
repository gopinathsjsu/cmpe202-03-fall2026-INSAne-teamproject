// ==========================================
// ACCOUNT HELPERS
// Where users go after logging in, and what the
// account menu in the navbar shows for each role.
// ==========================================

// After login or registration: admins go to the admin
// dashboard; guests and hosts go to the main page.
export function afterLoginPath(user) {
  return user?.role === "admin" ? "/admin" : "/";
}

// "Ada Lovelace" -> "AL", "cher" -> "C", "" -> "?"
export function initials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return "?";

  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";

  return (first + last).toUpperCase();
}

export function firstName(name) {
  return String(name || "").trim().split(/\s+/)[0] || "Account";
}

export const ROLE_LABELS = {
  customer: "Guest",
  host: "Host",
  admin: "Admin",
};

// Links in the account dropdown, by role.
export function accountMenuLinks(role) {
  if (role === "host") {
    return [
      { to: "/host", label: "My listings" },
      { to: "/host/add-listing", label: "Add a listing" },
      { to: "/host/bookings", label: "Reservations" },
      { to: "/messages", label: "Inbox" },
      { to: "/support", label: "Contact admin" },
    ];
  }

  if (role === "admin") {
    return [
      { to: "/admin", label: "Admin dashboard" },
      { to: "/support", label: "Admin inbox" },
    ];
  }

  return [
    { to: "/my-bookings", label: "My bookings" },
    { to: "/wishlist", label: "Wishlist" },
    { to: "/messages", label: "Messages" },
  ];
}
