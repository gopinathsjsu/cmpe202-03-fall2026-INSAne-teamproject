import { Link, NavLink } from "react-router-dom";
import {
  BarChart3,
  CalendarCheck,
  Compass,
  Heart,
  Inbox,
  LayoutDashboard,
  LifeBuoy,
  Luggage,
  MessageCircle,
  Plus,
  Building2,
} from "lucide-react";

import { logoutAndGoHome } from "../services/auth";
import AccountMenu from "./AccountMenu";
import ThemeToggle from "./ThemeToggle";
import Logo from "./Logo";

// ==========================================
// MAIN LINKS FOR EACH ROLE
// Everything else lives in the account menu.
// ==========================================
const NAV_LINKS = {
  guest: [{ to: "/", label: "Explore", icon: Compass, end: true }],
  customer: [
    { to: "/", label: "Explore", icon: Compass, end: true },
    { to: "/my-bookings", label: "Trips", icon: Luggage },
    { to: "/wishlist", label: "Wishlist", icon: Heart },
    { to: "/messages", label: "Messages", icon: MessageCircle },
  ],
  host: [
    { to: "/host", label: "Listings", icon: Building2, end: true },
    { to: "/host/bookings", label: "Reservations", icon: CalendarCheck },
    { to: "/host/analytics", label: "Analytics", icon: BarChart3 },
    { to: "/messages", label: "Inbox", icon: Inbox },
  ],
  admin: [
    { to: "/admin", label: "Dashboard", icon: LayoutDashboard },
    { to: "/support", label: "Support inbox", icon: LifeBuoy },
  ],
};

export default function Navbar({ user }) {
  const links = NAV_LINKS[user?.role] || NAV_LINKS.guest;

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link to="/" className="site-logo" aria-label="Insane Stays home">
          <Logo />
        </Link>

        <nav className="site-nav" aria-label="Main">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `site-nav-link${isActive ? " is-active" : ""}`
              }
            >
              <Icon size={18} strokeWidth={2} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="site-header-actions">
          {!user && (
            <Link to="/register" className="site-host-link">
              List your property
            </Link>
          )}

          {user?.role === "host" && (
            <Link to="/host/add-listing" className="site-host-link">
              <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
              Add listing
            </Link>
          )}

          <ThemeToggle />

          {user ? (
            <AccountMenu user={user} onLogout={logoutAndGoHome} />
          ) : (
            <>
              <Link to="/login" className="site-login-link">
                Log in
              </Link>
              <Link to="/register" className="site-signup-btn">
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
