"use client";

import { toggleMode } from "@/lib/theme-store";
import { IconMoon, IconSun } from "./icons";

/** Switches between your light and dark theme (chosen in Settings → Theme). Saved on this device. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => toggleMode()}
      aria-label="Switch between light and dark theme"
      title="Switch theme"
      className={`grid h-10 w-10 place-items-center rounded-full border border-rule bg-surface text-ink hover:bg-paper ${className}`}
    >
      {/* CSS picks the icon, so it's right on first paint: sun in dark mode, moon in light mode. */}
      <IconSun className="hidden h-5 w-5 dark:block" />
      <IconMoon className="h-5 w-5 dark:hidden" />
    </button>
  );
}
