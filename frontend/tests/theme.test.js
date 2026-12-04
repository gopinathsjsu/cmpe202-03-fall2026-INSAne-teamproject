import { test } from "node:test";
import assert from "node:assert/strict";

import {
  THEME_OPTIONS,
  normalizeThemePreference,
  resolveTheme,
} from "../src/utils/theme.js";

test("offers light, dark and system", () => {
  assert.deepEqual(THEME_OPTIONS.map((o) => o.value), ["light", "dark", "system"]);
});

test("unknown or missing preferences mean system", () => {
  assert.equal(normalizeThemePreference(null), "system");
  assert.equal(normalizeThemePreference("purple"), "system");
  assert.equal(normalizeThemePreference("dark"), "dark");
});

test("light and dark ignore the device setting", () => {
  assert.equal(resolveTheme("light", true), "light");
  assert.equal(resolveTheme("dark", false), "dark");
});

test("system follows the device setting", () => {
  assert.equal(resolveTheme("system", true), "dark");
  assert.equal(resolveTheme("system", false), "light");
  assert.equal(resolveTheme(undefined, true), "dark");
});
