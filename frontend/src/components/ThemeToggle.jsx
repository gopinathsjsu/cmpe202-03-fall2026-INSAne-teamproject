import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

import {
  THEME_EVENT,
  getActiveTheme,
  setThemePreference,
} from "../utils/theme";

// ==========================================
// THEME SWITCH (header)
// One click flips between light and dark.
// "System" stays available in Account settings.
// ==========================================
export default function ThemeToggle() {
  const [theme, setTheme] = useState(getActiveTheme);

  useEffect(() => {
    const sync = (event) => setTheme(event.detail.theme);
    window.addEventListener(THEME_EVENT, sync);
    return () => window.removeEventListener(THEME_EVENT, sync);
  }, []);

  const next = theme === "dark" ? "light" : "dark";
  const label = `Switch to ${next} mode`;

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={() => setThemePreference(next)}
      aria-label={label}
      title={label}
    >
      {theme === "dark" ? (
        <Sun size={18} strokeWidth={2} aria-hidden="true" />
      ) : (
        <Moon size={18} strokeWidth={2} aria-hidden="true" />
      )}
    </button>
  );
}
