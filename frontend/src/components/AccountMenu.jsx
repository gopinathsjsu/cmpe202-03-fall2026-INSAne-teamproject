import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import {
  ROLE_LABELS,
  accountMenuLinks,
  firstName,
  initials,
} from "../utils/account";

// ==========================================
// ACCOUNT MENU (top right of the navbar)
// Avatar + first name; opens a menu with the
// user's details, their pages, settings, and log out.
// ==========================================
export default function AccountMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);
  const buttonRef = useRef(null);

  // Close on outside click or Escape.
  useEffect(() => {
    if (!open) return undefined;

    function handlePointer(event) {
      if (!wrapperRef.current?.contains(event.target)) setOpen(false);
    }

    function handleKey(event) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div className="account-menu" ref={wrapperRef}>
      <button
        type="button"
        ref={buttonRef}
        className="account-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${user.name || "your account"}`}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="account-avatar" aria-hidden="true">
          {initials(user.name)}
        </span>
        <span className="account-name">{firstName(user.name)}</span>
        <span className="account-caret" aria-hidden="true">▾</span>
      </button>

      {open && (
        <div className="account-dropdown" role="menu">
          <div className="account-dropdown-header">
            <span className="account-avatar account-avatar-lg" aria-hidden="true">
              {initials(user.name)}
            </span>
            <div>
              <strong>{user.name}</strong>
              <span>{user.email}</span>
              <span className="account-role">{ROLE_LABELS[user.role] || user.role}</span>
            </div>
          </div>

          <div className="account-dropdown-section">
            {accountMenuLinks(user.role).map((link) => (
              <Link key={link.to + link.label} to={link.to} role="menuitem" onClick={close}>
                {link.label}
              </Link>
            ))}
          </div>

          <div className="account-dropdown-section">
            <Link to="/account" role="menuitem" onClick={close}>
              Account settings
            </Link>
            <button
              type="button"
              role="menuitem"
              className="account-logout"
              onClick={() => {
                close();
                onLogout();
              }}
            >
              Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
