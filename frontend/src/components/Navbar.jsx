import { Link } from "react-router-dom";
import { logoutAndGoHome } from "../services/auth";
import AccountMenu from "./AccountMenu";

export default function Navbar({ user }) {

  // ==========================================
  // HANDLE LOGOUT
  // ==========================================
  const handleLogout = () => {
    logoutAndGoHome();
  };

  // ==========================================
  // RENDER NAVBAR
  // ==========================================
  return (
    <nav className="navbar">
      {/* WEBSITE LOGO */}
      <Link to="/" className="logo">
        <span className="logo-icon">⌂</span>
        Insane Stays
      </Link>

      <div className="nav-links">
        <Link to="/">Home</Link>

        {user ? (
          <>
            {/* CUSTOMER NAVIGATION */}
            {user.role === "customer" && (
              <>
                <Link to="/my-bookings">
                  My Bookings
                </Link>

                <Link to="/wishlist">
                  Wishlist
                </Link>

                <Link to="/messages">
                  Messages
                </Link>
              </>
            )}

            {/* HOST NAVIGATION */}
            {user.role === "host" && (
              <>
                <Link to="/host">
                  My Listings
                </Link>

                <Link to="/host/add-listing">
                  Add Listing
                </Link>

                <Link to="/host/bookings">
                  My Reservations
                </Link>

                <Link to="/messages">
                  Host Inbox
                </Link>

                <Link to="/support">
                  Contact Admin
                </Link>
              </>
            )}

            {/* ADMIN NAVIGATION */}
            {user.role === "admin" && (
              <>
                <Link to="/admin">
                  Admin Dashboard
                </Link>

                <Link to="/support">
                  Admin Inbox
                </Link>
              </>
            )}

            {/* LOGGED-IN USER: avatar, name, account menu */}
            <AccountMenu user={user} onLogout={handleLogout} />
          </>
        ) : (
          <>
            <Link to="/login">
              Login
            </Link>

            <Link
              to="/register"
              className="nav-signup"
            >
              Register
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}
