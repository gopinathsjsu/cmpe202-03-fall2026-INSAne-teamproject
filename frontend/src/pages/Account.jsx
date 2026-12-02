import { Link } from "react-router-dom";

import { logoutAndGoHome } from "../services/auth";

import {
  ROLE_LABELS,
  accountMenuLinks,
  initials,
} from "../utils/account";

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
