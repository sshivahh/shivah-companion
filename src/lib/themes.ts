import { bestOn, contrast, ensureContrast, hexToRgb, hslToHex, isDarkColor, mix, rgbToHsl } from "./color";

/** The five colours that make a theme. Everything else is derived. */
export type ThemeColors = {
  bg: string; // page background
  surface: string; // cards, bars, dialogs
  text: string; // main text
  sub: string; // secondary text: labels, hints
  accent: string; // primary: main buttons, selected items, today
};

export type ThemePreset = { id: string; name: string; colors: ThemeColors };

const t = (id: string, name: string, bg: string, surface: string, text: string, sub: string, accent: string): ThemePreset => ({
  id,
  name,
  colors: { bg, surface, text, sub, accent },
});

/** Light themes first, then dark. "paper" and "ink" are the app's defaults. */
export const PRESETS: ThemePreset[] = [
  t("paper", "paper", "#f2f4f7", "#ffffff", "#16213e", "#657089", "#16213e"),
  t("sand", "sand", "#f3efe6", "#fbf8f1", "#3b3226", "#8a7d6a", "#c2652a"),
  t("mint", "mint cream", "#eef5f0", "#fafdfb", "#1f3b2d", "#5f7d6c", "#2f8f5b"),
  t("lilac", "lilac", "#f1eef8", "#fbfaff", "#2e2442", "#7a6f93", "#7c5cd6"),
  t("peach", "peach", "#fbefe9", "#fffaf7", "#4a2b20", "#9a7466", "#d9583a"),
  t("sky", "sky", "#eaf3fb", "#f8fbff", "#12324d", "#5c7894", "#2f6fdb"),
  t("bubblegum", "bubblegum", "#fdeef4", "#fff8fb", "#4a1f33", "#9c6b82", "#d4458e"),
  t("matcha", "matcha", "#eef0e5", "#f8f9f2", "#2f3a1f", "#6e7a58", "#5d7f1c"),
  t("solarized-light", "solarized light", "#fdf6e3", "#eee8d5", "#586e75", "#6c7f86", "#268bd2"),
  t("gruvbox-light", "gruvbox light", "#fbf1c7", "#f2e5bc", "#3c3836", "#7c6f64", "#d65d0e"),
  t("rose-pine-dawn", "rose pine dawn", "#faf4ed", "#fffaf3", "#575279", "#7d7896", "#b4637a"),
  t("nord-light", "nord light", "#eceff4", "#e5e9f0", "#2e3440", "#4c566a", "#5e81ac"),
  t("lemonade", "lemonade", "#fffbe6", "#fffef7", "#3d3416", "#8a7f4f", "#a87d00"),

  t("ink", "ink", "#0f131b", "#171c26", "#e6eaf2", "#8b94a7", "#e6eaf2"),
  t("midnight", "midnight", "#0b1020", "#131a2e", "#dbe4ff", "#7b88b0", "#6ea8ff"),
  t("dracula", "dracula", "#282a36", "#343746", "#f8f8f2", "#9aa0c3", "#bd93f9"),
  t("nord", "nord", "#2e3440", "#3b4252", "#eceff4", "#9aa5b8", "#88c0d0"),
  t("gruvbox-dark", "gruvbox dark", "#282828", "#32302f", "#ebdbb2", "#a89984", "#fabd2f"),
  t("catppuccin", "catppuccin", "#1e1e2e", "#313244", "#cdd6f4", "#9399b2", "#cba6f7"),
  t("rose-pine", "rose pine", "#191724", "#1f1d2e", "#e0def4", "#908caa", "#ebbcba"),
  t("tokyo-night", "tokyo night", "#1a1b26", "#24283b", "#c0caf5", "#7a82ad", "#7aa2f7"),
  t("solarized-dark", "solarized dark", "#002b36", "#073642", "#93a1a1", "#6c868c", "#b58900"),
  t("forest", "forest", "#121a15", "#1a251e", "#dce9df", "#87a08f", "#7bd389"),
  t("ember", "ember", "#1a1310", "#251b17", "#f2e3da", "#a88c7e", "#ff8a4c"),
  t("ocean", "ocean", "#0d1b22", "#13262f", "#d7ecf2", "#7fa3b0", "#2ec4b6"),
  t("grape", "grape", "#1b1026", "#261736", "#eadcf8", "#9b85b5", "#c77dff"),
  t("mono", "mono", "#111111", "#1b1b1b", "#eeeeee", "#8a8a8a", "#ffffff"),
];

export const DEFAULT_LIGHT = "paper";
export const DEFAULT_DARK = "ink";

export const presetById = (id: string) => PRESETS.find((p) => p.id === id);
export const isDarkTheme = (c: ThemeColors) => isDarkColor(c.bg);

/** CSS custom properties for a theme (the names the app's styles already use). */
export function themeVars(c: ThemeColors): Record<string, string> {
  return {
    "--paper": c.bg,
    "--surface": c.surface,
    "--ink": c.text,
    "--pencil": c.sub,
    "--rule": mix(c.bg, c.text, isDarkTheme(c) ? 0.12 : 0.08),
    "--accent": c.accent,
    "--on-accent": bestOn(c.accent, [c.bg, c.text]),
  };
}

/**
 * Builds a full, readable theme from just a primary and a background colour.
 * Text gets a hint of the primary's hue and is pushed to strong contrast.
 */
export function deriveTheme(primary: string, bg: string): ThemeColors {
  const dark = isDarkColor(bg);
  const [h] = rgbToHsl(hexToRgb(primary));
  const tintedText = dark ? hslToHex(h, 0.25, 0.92) : hslToHex(h, 0.45, 0.14);
  const text = ensureContrast(tintedText, bg, 10);
  const sub = ensureContrast(mix(text, bg, 0.45), bg, 3.5);
  const surface = dark ? mix(bg, "#ffffff", 0.05) : mix(bg, "#ffffff", 0.65);
  return { bg, surface, text, sub, accent: primary };
}

/**
 * Primary colours that suit a background: harmonies around a base hue
 * (the current primary's, if any), each tuned to be visible on the background.
 */
export function suggestAccents(bg: string, primary?: string) {
  const base = primary ?? bg;
  const [h0, s0] = rgbToHsl(hexToRgb(base));
  const h = s0 < 0.08 ? 210 : h0; // greys have no hue; start from blue
  const sat = 0.72;
  const make = (label: string, hue: number) => {
    const dark = isDarkColor(bg);
    const c = ensureContrast(hslToHex(hue, sat, dark ? 0.62 : 0.42), bg, 3.2);
    return { label, hex: c };
  };
  return [
    make("Complementary", h + 180),
    make("Analogous", h + 30),
    make("Analogous", h - 30),
    make("Triadic", h + 120),
    make("Triadic", h - 120),
    make("Split", h + 150),
    make("Split", h + 210),
  ];
}

/** Warns when a primary would be hard to see on the background. */
export const accentIsWeak = (c: ThemeColors) => contrast(c.accent, c.bg) < 2.2;
