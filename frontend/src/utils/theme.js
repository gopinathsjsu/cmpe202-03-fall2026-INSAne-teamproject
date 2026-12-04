// ==========================================
// THEME (light / dark / system)
// The choice is saved in this browser and
// applied as <html data-theme="light|dark">.
// "system" follows the device setting and
// updates live when the device switches.
// index.html applies the saved theme before
// the app loads, so pages never flash white.
// ==========================================

export const THEME_KEY = "insane_theme";

export const THEME_OPTIONS = [
  { value: "light", label: "Light", description: "Always light" },
  { value: "dark", label: "Dark", description: "Always dark" },
  { value: "system", label: "System", description: "Match your device" },
];

const VALID = new Set(THEME_OPTIONS.map((option) => option.value));
const DARK_QUERY = "(prefers-color-scheme: dark)";

// Anything unknown (or nothing saved) means "system".
export function normalizeThemePreference(value) {
  return VALID.has(value) ? value : "system";
}

// The theme actually shown for a preference.
export function resolveTheme(preference, systemPrefersDark) {
  const choice = normalizeThemePreference(preference);

  if (choice === "system") {
    return systemPrefersDark ? "dark" : "light";
  }

  return choice;
}

function systemPrefersDark() {
  return Boolean(
    typeof window !== "undefined" &&
      window.matchMedia?.(DARK_QUERY).matches
  );
}

export function getThemePreference() {
  try {
    return normalizeThemePreference(localStorage.getItem(THEME_KEY));
  } catch {
    return "system";
  }
}

// Fired on window whenever the shown theme or the
// saved choice changes: detail = { preference, theme }.
export const THEME_EVENT = "insane-theme-change";

export function applyTheme(preference = getThemePreference()) {
  if (typeof document === "undefined") return;

  const theme = resolveTheme(preference, systemPrefersDark());
  document.documentElement.dataset.theme = theme;

  window.dispatchEvent(
    new CustomEvent(THEME_EVENT, {
      detail: { preference: normalizeThemePreference(preference), theme },
    })
  );
}

// The theme on screen right now ("light" or "dark").
export function getActiveTheme() {
  if (typeof document === "undefined") return "light";
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function setThemePreference(preference) {
  const choice = normalizeThemePreference(preference);

  try {
    localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Private mode etc.: still apply for this visit.
  }

  applyTheme(choice);
}

// Call once at startup: keeps "system" in sync
// with the device and other open tabs in sync
// with each other.
export function initTheme() {
  if (typeof window === "undefined") return;

  applyTheme();

  window.matchMedia?.(DARK_QUERY).addEventListener?.("change", () => {
    if (getThemePreference() === "system") applyTheme("system");
  });

  window.addEventListener("storage", (event) => {
    if (event.key === THEME_KEY) applyTheme();
  });
}
