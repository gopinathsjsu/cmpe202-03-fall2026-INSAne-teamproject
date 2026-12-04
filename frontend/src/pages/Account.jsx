import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { logoutAndGoHome } from "../services/auth";

import {
  ROLE_LABELS,
  accountMenuLinks,
  initials,
} from "../utils/account";

import {
  THEME_EVENT,
  THEME_OPTIONS,
  getThemePreference,
  setThemePreference,
} from "../utils/theme";

const THEME_ICONS = { light: "☀️", dark: "🌙", system: "💻" };

// ==========================================
// APPEARANCE: light / dark / system
// ==========================================
function AppearanceSetting() {
  const [theme, setTheme] = useState(getThemePreference);

  // Stay in sync with the switch in the header.
  useEffect(() => {
    const sync = (event) => setTheme(event.detail.preference);
    window.addEventListener(THEME_EVENT, sync);
    return () => window.removeEventListener(THEME_EVENT, sync);
  }, []);

  function choose(value) {
    setTheme(value);
    setThemePreference(value);
  }

  return (
    <fieldset className="theme-options">
      <legend className="sr-only">Theme</legend>

      {THEME_OPTIONS.map((option) => (
        <label
          key={option.value}
          className={`theme-option${theme === option.value ? " is-selected" : ""}`}
        >
          <input
            type="radio"
            name="theme"
            value={option.value}
            checked={theme === option.value}
            onChange={() => choose(option.value)}
          />
          <span className="theme-option-icon" aria-hidden="true">
            {THEME_ICONS[option.value]}
          </span>
          <strong>{option.label}</strong>
          <span className="theme-option-description">{option.description}</span>
        </label>
      ))}
    </fieldset>
  );
}

// ==========================================
// ACCOUNT PAGE (/account)
// The signed-in user's profile and shortcuts.
// ==========================================
export default function Account({ user }) {
  return (
    <main className="account-page">
      <div className="account-card">
        <div className="account-profile">
          <span className="account-avatar account-avatar-xl" aria-hidden="true">
            {initials(user.name)}
          </span>
          <div>
            <h1>{user.name}</h1>
            <p className="account-role">{ROLE_LABELS[user.role] || user.role} account</p>
          </div>
        </div>

        <h2>Profile</h2>
        <dl className="account-details">
          <div>
            <dt>Name</dt>
            <dd>{user.name}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{user.email}</dd>
          </div>
          <div>
            <dt>Account type</dt>
            <dd>{ROLE_LABELS[user.role] || user.role}</dd>
          </div>
        </dl>

        <h2>Appearance</h2>
        <AppearanceSetting />

        <h2>Your pages</h2>
        <div className="account-shortcuts">
          {accountMenuLinks(user.role).map((link) => (
            <Link key={link.to + link.label} to={link.to}>
              {link.label}
            </Link>
          ))}
        </div>

        <button type="button" className="outline-btn account-page-logout" onClick={logoutAndGoHome}>
          Log out
        </button>
      </div>
    </main>
  );
}
