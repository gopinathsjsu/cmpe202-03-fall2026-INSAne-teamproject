import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarCheck, Globe, MessageCircle, ShieldCheck } from "lucide-react";

import {
  THEME_EVENT,
  THEME_OPTIONS,
  getThemePreference,
  setThemePreference,
} from "../utils/theme";

// What the site actually does, shown above the links.
const HIGHLIGHTS = [
  {
    icon: ShieldCheck,
    title: "Approved listings",
    text: "Every stay is reviewed by our team before it goes live.",
  },
  {
    icon: CalendarCheck,
    title: "Live availability",
    text: "See open dates instantly, with suggestions if yours are taken.",
  },
  {
    icon: MessageCircle,
    title: "Talk to your host",
    text: "Message hosts with questions before you book.",
  },
];

// Footer link columns. Account links depend on who
// is signed in so every link goes somewhere useful.
function footerColumns(user) {
  const role = user?.role;

  const support = [
    { to: "/help", label: "Help Center" },
    { to: "/safety", label: "Safety & trust" },
    { to: "/cancellation", label: "Cancellation options" },
    { to: "/accessibility", label: "Accessibility" },
    role === "host"
      ? { to: "/support", label: "Contact admin" }
      : role === "admin"
        ? { to: "/support", label: "Support inbox" }
        : { to: "/help#contact", label: "Contact us" },
  ];

  const hosting = [
    ...(role === "host"
      ? [
          { to: "/host/add-listing", label: "Add a listing" },
          { to: "/host", label: "Your listings" },
          { to: "/host/bookings", label: "Reservations" },
          { to: "/host/analytics", label: "Analytics" },
        ]
      : role === "admin"
        ? [{ to: "/admin", label: "Admin dashboard" }]
        : role === "customer"
          ? []
          : [
              { to: "/register", label: "List your property" },
              { to: "/login", label: "Host log in" },
            ]),
    { to: "/host-resources", label: "Host resources" },
    { to: "/hosting-standards", label: "Hosting standards" },
  ];

  const travel = [
    { to: "/", label: "Find a stay" },
    ...(role === "customer"
      ? [
          { to: "/my-bookings", label: "Your trips" },
          { to: "/wishlist", label: "Wishlist" },
          { to: "/messages", label: "Messages" },
        ]
      : []),
    ...(role === "host" ? [{ to: "/messages", label: "Inbox" }] : []),
    ...(user
      ? [{ to: "/account", label: "Account settings" }]
      : [
          { to: "/login", label: "Log in" },
          { to: "/register", label: "Create an account" },
        ]),
  ];

  const company = [
    { to: "/about", label: "About us" },
    { to: "/how-it-works", label: "How it works" },
    { to: "/privacy", label: "Privacy Policy" },
    { to: "/terms", label: "Terms of Service" },
  ];

  return [
    { title: "Support", links: support },
    { title: "Hosting", links: hosting },
    { title: "Travel", links: travel },
    { title: "Insane Stays", links: company },
  ];
}

const LEGAL_LINKS = [
  { to: "/privacy", label: "Privacy" },
  { to: "/terms", label: "Terms" },
  { to: "/cookies", label: "Cookies" },
];

// Toggle mark shown next to "Your privacy choices",
// the common way sites point to privacy controls.
function PrivacyChoicesIcon() {
  return (
    <svg
      className="privacy-choices-icon"
      viewBox="0 0 30 14"
      width="30"
      height="14"
      aria-hidden="true"
    >
      <rect x="0.75" y="0.75" width="28.5" height="12.5" rx="6.25" fill="var(--surface)" stroke="currentColor" strokeWidth="1.5" />
      <path d="M15 0.75h7.75a6.25 6.25 0 0 1 0 12.5H12.5z" fill="currentColor" />
      <path d="M6 7.2l2 2 3.6-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19.5 4.6l4 4.8M23.5 4.6l-4 4.8" stroke="var(--surface)" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function FooterThemeSelect() {
  const [preference, setPreference] = useState(getThemePreference);

  useEffect(() => {
    const sync = (event) => setPreference(event.detail.preference);
    window.addEventListener(THEME_EVENT, sync);
    return () => window.removeEventListener(THEME_EVENT, sync);
  }, []);

  return (
    <label className="footer-theme">
      <span>Theme</span>
      <select
        value={preference}
        onChange={(event) => setThemePreference(event.target.value)}
      >
        {THEME_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

// ==========================================
// SITE FOOTER
// ==========================================
export default function Footer({ user }) {
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <ul className="footer-highlights">
          {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <span className="footer-highlight-icon" aria-hidden="true">
                <Icon size={20} strokeWidth={2} />
              </span>
              <div>
                <strong>{title}</strong>
                <p>{text}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="footer-main">
          {footerColumns(user).map((column) => (
            <nav
              key={column.title}
              className="footer-column"
              aria-label={column.title}
            >
              <h2>{column.title}</h2>
              <ul>
                {column.links.map((link) => (
                  <li key={link.to + link.label}>
                    <Link to={link.to}>{link.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="footer-bottom">
          <div className="footer-legal">
            <ul>
              <li>© {year} Insane Stays</li>
              {LEGAL_LINKS.map((link) => (
                <li key={link.to}>
                  <Link to={link.to}>{link.label}</Link>
                </li>
              ))}
              <li>
                <Link to="/privacy-choices" className="footer-privacy-choices">
                  Your privacy choices
                  <PrivacyChoicesIcon />
                </Link>
              </li>
            </ul>
          </div>

          <div className="footer-settings">
            <span className="footer-setting" title="Language">
              <Globe size={16} strokeWidth={2} aria-hidden="true" />
              English (US)
            </span>
            <span className="footer-setting" title="Currency">
              $ USD
            </span>
            <FooterThemeSelect />
          </div>
        </div>
      </div>
    </footer>
  );
}
