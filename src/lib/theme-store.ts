"use client";

import { LEGACY_KEY, STORAGE_KEY } from "./theme-boot";
import { DEFAULT_DARK, DEFAULT_LIGHT, type ThemeColors, isDarkTheme, presetById, themeVars } from "./themes";

/** A theme choice: one of the presets, or your own colours. */
export type ThemeChoice = { kind: "preset"; id: string } | { kind: "custom"; colors: ThemeColors };

export type Mode = "light" | "dark";

/**
 * Saved per device. You keep one light and one dark theme; the toggle flips between them.
 * `vars` is cached so the tiny script in <head> can apply the theme before first paint.
 */
export type ThemeState = {
  mode: Mode;
  light: ThemeChoice;
  dark: ThemeChoice;
  vars?: Record<Mode, Record<string, string>>;
};

export const THEME_EVENT = "themechange";

export function colorsOf(choice: ThemeChoice): ThemeColors {
  if (choice.kind === "custom") return choice.colors;
  return (presetById(choice.id) ?? presetById(DEFAULT_LIGHT)!).colors;
}

function systemMode(): Mode {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function loadTheme(): ThemeState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const s = JSON.parse(raw) as ThemeState;
      if ((s.mode === "light" || s.mode === "dark") && s.light && s.dark) return s;
    }
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy === "light" || legacy === "dark") return { mode: legacy, light: { kind: "preset", id: DEFAULT_LIGHT }, dark: { kind: "preset", id: DEFAULT_DARK } };
  } catch {
    // Private mode etc. Fall through to defaults.
  }
  return { mode: systemMode(), light: { kind: "preset", id: DEFAULT_LIGHT }, dark: { kind: "preset", id: DEFAULT_DARK } };
}

/** Puts a set of colours on the page right now (used for previews too). */
export function paint(colors: ThemeColors) {
  const root = document.documentElement;
  for (const [k, v] of Object.entries(themeVars(colors))) root.style.setProperty(k, v);
  root.dataset.theme = isDarkTheme(colors) ? "dark" : "light";
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", colors.surface));
}

/** Saves the state, applies its current mode, and tells the UI. */
export function commitTheme(state: ThemeState) {
  const full: ThemeState = {
    ...state,
    vars: { light: themeVars(colorsOf(state.light)), dark: themeVars(colorsOf(state.dark)) },
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(full));
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    // Still applies for this visit.
  }
  paint(colorsOf(state[state.mode]));
  window.dispatchEvent(new CustomEvent(THEME_EVENT));
  return full;
}

/** Uses a theme: it becomes your light or dark theme (depending on its background) and is shown now. */
export function chooseTheme(choice: ThemeChoice) {
  const s = loadTheme();
  const slot: Mode = isDarkTheme(colorsOf(choice)) ? "dark" : "light";
  return commitTheme({ ...s, [slot]: choice, mode: slot });
}

/** The top-bar toggle: switch between your light and dark theme. */
export function toggleMode() {
  const s = loadTheme();
  return commitTheme({ ...s, mode: s.mode === "dark" ? "light" : "dark" });
}
