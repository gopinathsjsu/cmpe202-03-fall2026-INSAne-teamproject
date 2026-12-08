import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";

import {
  INFO_GROUPS,
  INFO_PAGES,
  LAST_UPDATED,
  findInfoPage,
  infoPath,
} from "../content/infoPages";
import { logoutAndGoHome } from "../services/auth";
import {
  THEME_EVENT,
  THEME_KEY,
  setThemePreference,
} from "../utils/theme";

// ==========================================
// DEVICE STORAGE (Your privacy choices)
// Shows what the site keeps in this browser
// and lets the visitor clear it.
// ==========================================
const STORED_ITEMS = [
  {
    keys: ["rental_app_token", "rental_app_session"],
    label: "Sign-in",
    purpose: "Keeps you logged in on this device.",
  },
  {
    keys: [THEME_KEY],
    label: "Appearance",
    purpose: "Remembers light, dark or system theme.",
  },
];

function readStored() {
  return STORED_ITEMS.map((item) => ({
    ...item,
    present: item.keys.some((key) => localStorage.getItem(key) !== null),
  }));
}

function DeviceStorage() {
  const [items, setItems] = useState(readStored);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const refresh = () => setItems(readStored());
    window.addEventListener(THEME_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(THEME_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const resetAppearance = () => {
    setThemePreference("system");
    localStorage.removeItem(THEME_KEY);
    setItems(readStored());
    setNotice("Appearance reset. The site now follows your device setting.");
  };

  const signedIn = items[0].present;

  return (
    <section className="info-section privacy-storage" aria-labelledby="stored-heading">
      <h2 id="stored-heading">Stored on this device</h2>
      <p>
        No advertising or tracking cookies. Only these items, which the
        site needs to work:
      </p>

      <ul className="privacy-storage-list">
        {items.map((item) => (
          <li key={item.label}>
            <div>
              <strong>{item.label}</strong>
              <span>{item.purpose}</span>
            </div>
            <span
              className={`privacy-storage-status${item.present ? " is-on" : ""}`}
            >
              {item.present ? "Saved" : "Not saved"}
            </span>
          </li>
        ))}
      </ul>

      <div className="privacy-storage-actions">
        <button
          type="button"
          className="outline-btn"
          onClick={resetAppearance}
          disabled={!items[1].present}
        >
          Reset appearance
        </button>
        <button
          type="button"
          className="outline-btn"
          onClick={logoutAndGoHome}
          disabled={!signedIn}
        >
          Sign out and remove sign-in
        </button>
      </div>

      <p className="privacy-storage-notice" role="status">
        {notice}
      </p>
    </section>
  );
}

// ==========================================
// INFO PAGE (help, legal, company)
// ==========================================
export default function InfoPage({ slug }) {
  const page = findInfoPage(slug);
  const { hash } = useLocation();

  // Start at the top, or at the section named in the
  // link (for example /help#contact).
  useEffect(() => {
    const target = hash && document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [page, hash]);

  useEffect(() => {
    if (!page) return undefined;
    const previous = document.title;
    document.title = `${page.title} · Insane Stays`;
    return () => {
      document.title = previous;
    };
  }, [page]);

  if (!page) return null;

  return (
    <div className="info-page">
      <aside className="info-sidebar" aria-label="Help and policies">
        {INFO_GROUPS.map((group) => (
          <nav key={group} aria-label={group}>
            <h2>{group}</h2>
            <ul>
              {INFO_PAGES.filter((item) => item.group === group).map((item) => (
                <li key={item.slug}>
                  <NavLink
                    to={infoPath(item.slug)}
                    className={({ isActive }) => (isActive ? "is-active" : undefined)}
                  >
                    {item.title}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </aside>

      <article className="info-content">
        <p className="info-eyebrow">{page.group}</p>
        <h1>{page.title}</h1>
        {page.updated && (
          <p className="info-updated">Last updated {LAST_UPDATED}</p>
        )}
        <p className="info-intro">{page.intro}</p>

        {page.choices && <DeviceStorage />}

        {page.sections.map((section) => (
          <section
            key={section.heading}
            id={section.id}
            className="info-section"
          >
            <h2>{section.heading}</h2>
            {section.body?.map((text) => (
              <p key={text}>{text}</p>
            ))}
            {section.list && (
              <ul>
                {section.list.map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
            )}
          </section>
        ))}

        <p className="info-back">
          <Link to="/">← Back to Insane Stays</Link>
        </p>
      </article>
    </div>
  );
}
