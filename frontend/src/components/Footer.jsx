import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarCheck, MessageCircle, ShieldCheck } from "lucide-react";

import Logo from "./Logo";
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

// Footer link columns. Links depend on who is
// signed in so every link goes somewhere useful.
function footerColumns(user) {
  const role = user?.role;

  const explore = [
    { to: "/", label: "Find a stay" },
    ...(role === "customer"
      ? [
          { to: "/my-bookings", label: "Your trips" },
          { to: "/wishlist", label: "Wishlist" },
        ]
      : []),
  ];

  const hosting =
    role === "host"
      ? [
          { to: "/host/add-listing", label: "Add a listing" },
          { to: "/host", label: "Your listings" },
          { to: "/host/bookings", label: "Reservations" },
        ]
      : role === "admin"
        ? [{ to: "/admin", label: "Admin dashboard" }]
        : [
            { to: "/register", label: "List your property" },
            { to: "/login", label: "Host log in" },
          ];

  const account = user
    ? [
        { to: "/account", label: "Account settings" },
        ...(role === "admin"
          ? [{ to: "/support", label: "Support inbox" }]
          : [{ to: "/messages", label: role === "host" ? "Inbox" : "Messages" }]),
        ...(role === "host" ? [{ to: "/support", label: "Contact admin" }] : []),
      ]
    : [
        { to: "/login", label: "Log in" },
        { to: "/register", label: "Create an account" },
      ];

  return [
    { title: "Explore", links: explore },
    { title: "Hosting", links: hosting },
    { title: "Your account", links: account },
  ];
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
          <div className="footer-brand">
            <Link to="/" className="site-logo" aria-label="Insane Stays home">
              <Logo />
            </Link>
            <p>
              Homes, cabins and city stays across the US and around the
              world. Book with confidence, host with ease.
            </p>
          </div>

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
          <p>
            © {year} Insane Stays · CMPE 202 team project
          </p>
          <FooterThemeSelect />
        </div>
      </div>
    </footer>
  );
}
