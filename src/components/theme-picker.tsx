"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { isHex } from "@/lib/color";
import { STORAGE_KEY } from "@/lib/theme-boot";
import { THEME_EVENT, type ThemeChoice, chooseTheme, colorsOf, commitTheme, loadTheme, paint } from "@/lib/theme-store";
import { PRESETS, type ThemeColors, accentIsWeak, deriveTheme, isDarkTheme, suggestAccents } from "@/lib/themes";
import { IconCheck } from "./icons";

// Re-render when the theme changes (here, via the top-bar toggle, or another tab).
function subscribe(cb: () => void) {
  window.addEventListener(THEME_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(THEME_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}
const snapshot = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "default";
  } catch {
    return "default";
  }
};

const sameChoice = (a: ThemeChoice, b: ThemeChoice) =>
  a.kind === b.kind && (a.kind === "preset" ? a.id === (b as { id: string }).id : JSON.stringify(a.colors) === JSON.stringify((b as { colors: ThemeColors }).colors));

export function ThemePicker() {
  // Server render shows nothing selected; the browser fills in the saved choice.
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  const state = raw === null ? null : loadTheme();
  const [editing, setEditing] = useState(false);

  const light = PRESETS.filter((p) => !isDarkTheme(p.colors));
  const dark = PRESETS.filter((p) => isDarkTheme(p.colors));
  const inUse = state ? state[state.mode] : null;

  return (
    <div className="space-y-6">
      {state && (
        <div className="grid grid-cols-2 gap-2">
          {(["light", "dark"] as const).map((mode) => {
            const c = colorsOf(state[mode]);
            const name = state[mode].kind === "preset" ? PRESETS.find((p) => p.id === (state[mode] as { id: string }).id)?.name : "custom";
            const active = state.mode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => commitTheme({ ...state, mode })}
                aria-pressed={active}
                className={`flex items-center gap-3 rounded-xl border p-3 text-left ${active ? "border-accent ring-1 ring-accent" : "border-rule hover:bg-paper"}`}
              >
                <Swatch colors={c} />
                <span className="min-w-0">
                  <span className="block text-[13px] text-pencil">{mode === "light" ? "Light theme" : "Dark theme"}</span>
                  <span className="block truncate text-[15px] font-semibold">{name}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}

      <ThemeGrid title="Light" presets={light} state={state} />
      <ThemeGrid title="Dark" presets={dark} state={state} />

      <section className="rounded-2xl border border-rule p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-[17px] font-semibold">Custom theme</h3>
            <p className="text-[15px] text-pencil">Pick a primary and a background; the rest is worked out for you.</p>
          </div>
          {!editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="shrink-0 rounded-xl bg-accent px-4 py-2.5 text-[15px] font-semibold text-on-accent hover:opacity-90"
            >
              {inUse?.kind === "custom" ? "Edit" : "Create"}
            </button>
          )}
        </div>
        {editing && state && <CustomEditor start={colorsOf(state[state.mode])} onClose={() => setEditing(false)} />}
      </section>
    </div>
  );
}

function ThemeGrid({ title, presets, state }: { title: string; presets: typeof PRESETS; state: ReturnType<typeof loadTheme> | null }) {
  return (
    <section>
      <h3 className="mb-2 px-1 text-[15px] font-semibold text-pencil">{title}</h3>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
        {presets.map((p) => {
          const c = p.colors;
          const choice: ThemeChoice = { kind: "preset", id: p.id };
          const saved = state ? sameChoice(state.light, choice) || sameChoice(state.dark, choice) : false;
          const showing = state ? sameChoice(state[state.mode], choice) : false;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => chooseTheme(choice)}
              aria-pressed={showing}
              aria-label={`${p.name} theme${saved ? (showing ? ", in use" : ", your other theme") : ""}`}
              className="relative flex h-11 items-center justify-between gap-2 rounded-xl px-3 text-[15px] font-semibold transition-transform active:scale-[0.98]"
              style={{
                background: c.bg,
                color: c.accent,
                boxShadow: showing ? `0 0 0 2px ${c.accent}` : saved ? `0 0 0 1px ${c.accent}` : `inset 0 0 0 1px ${c.surface === c.bg ? c.sub : c.surface}`,
              }}
            >
              <span className="truncate">{p.name}</span>
              <span className="flex shrink-0 items-center gap-1" aria-hidden>
                {showing ? (
                  <IconCheck className="h-4 w-4" />
                ) : (
                  [c.accent, c.sub, c.text].map((d, i) => <span key={i} className="h-2.5 w-2.5 rounded-full" style={{ background: d }} />)
                )}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Swatch({ colors: c }: { colors: ThemeColors }) {
  return (
    <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-lg" style={{ background: c.bg, boxShadow: `inset 0 0 0 1px ${c.sub}55` }}>
      <span className="h-3 w-3 rounded-full" style={{ background: c.accent }} />
    </span>
  );
}

type Overrides = Partial<Pick<ThemeColors, "surface" | "text" | "sub">>;

function CustomEditor({ start, onClose }: { start: ThemeColors; onClose: () => void }) {
  const [primary, setPrimary] = useState(start.accent);
  const [bg, setBg] = useState(start.bg);
  const [overrides, setOverrides] = useState<Overrides>({});
  const [fineTune, setFineTune] = useState(false);
  const saved = useRef(false);

  const colors: ThemeColors = { ...deriveTheme(primary, bg), ...overrides };
  const weak = accentIsWeak(colors);

  // Live preview: the whole app shows the theme while you edit.
  useEffect(() => {
    paint(colors);
  });
  // Leaving without saving puts your saved theme back.
  useEffect(
    () => () => {
      if (!saved.current) {
        const s = loadTheme();
        paint(colorsOf(s[s.mode]));
      }
    },
    [],
  );

  function save() {
    saved.current = true;
    chooseTheme({ kind: "custom", colors });
    onClose();
  }

  return (
    <div className="mt-4 space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <ColorField label="Primary" hint="Buttons and selected items" value={primary} onChange={setPrimary} />
        <ColorField label="Background" hint="Light or dark, your choice" value={bg} onChange={setBg} />
      </div>

      <div>
        <p className="mb-2 text-[15px] font-semibold text-pencil">Primary colours that suit this background</p>
        <div className="flex flex-wrap gap-2">
          {suggestAccents(bg, primary).map((s, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setPrimary(s.hex)}
              title={`${s.label} ${s.hex}`}
              aria-label={`Use ${s.label.toLowerCase()} colour ${s.hex}`}
              className="flex items-center gap-2 rounded-full border border-rule py-1 pr-3 pl-1 text-[13px] hover:bg-paper"
            >
              <span className="h-6 w-6 rounded-full" style={{ background: s.hex, boxShadow: `inset 0 0 0 1px ${colors.sub}55` }} />
              {s.label}
            </button>
          ))}
        </div>
        {weak && <p className="mt-2 text-[13px] text-red-600 dark:text-red-400">This primary is hard to see on the background. Try one of the suggestions.</p>}
      </div>

      <div>
        <button type="button" onClick={() => setFineTune(!fineTune)} aria-expanded={fineTune} className="text-[15px] font-semibold underline underline-offset-4">
          {fineTune ? "Hide fine-tuning" : "Fine-tune cards and text colours"}
        </button>
        {fineTune && (
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {(
              [
                ["surface", "Cards"],
                ["text", "Text"],
                ["sub", "Secondary text"],
              ] as const
            ).map(([key, label]) => (
              <ColorField
                key={key}
                label={label}
                hint={overrides[key] ? "Custom" : "Auto"}
                value={colors[key]}
                onChange={(v) => setOverrides((o) => ({ ...o, [key]: v }))}
                onReset={
                  overrides[key]
                    ? () =>
                        setOverrides((o) => {
                          const next = { ...o };
                          delete next[key];
                          return next;
                        })
                    : undefined
                }
              />
            ))}
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-rule bg-surface py-3 text-[17px] font-semibold hover:bg-paper">
          Cancel
        </button>
        <button type="button" onClick={save} className="flex-1 rounded-xl bg-accent py-3 text-[17px] font-semibold text-on-accent hover:opacity-90">
          Use this theme
        </button>
      </div>
    </div>
  );
}

function ColorField({
  label,
  hint,
  value,
  onChange,
  onReset,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (hex: string) => void;
  onReset?: () => void;
}) {
  const [text, setText] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  // Keep the hex box in sync when the colour changes from elsewhere (picker, suggestions).
  if (value !== lastValue) {
    setLastValue(value);
    setText(value);
  }
  return (
    <div className="rounded-xl border border-rule bg-surface p-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[15px] font-semibold">{label}</span>
        <span className="text-[13px] text-pencil">
          {hint}
          {onReset && (
            <button type="button" onClick={onReset} className="ml-2 underline underline-offset-2">
              Reset
            </button>
          )}
        </span>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <label className="relative h-10 w-10 shrink-0 cursor-pointer overflow-hidden rounded-lg" style={{ background: value, boxShadow: "inset 0 0 0 1px rgb(0 0 0 / 0.15)" }}>
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`${label} colour`} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </label>
        <input
          value={text}
          onChange={(e) => {
            const v = e.target.value.trim();
            setText(v);
            const hex = v.startsWith("#") ? v : `#${v}`;
            if (isHex(hex)) onChange(hex.toLowerCase());
          }}
          spellCheck={false}
          aria-label={`${label} hex code`}
          className="min-w-0 flex-1 rounded-lg border border-rule bg-paper px-3 py-2 font-mono text-[15px] uppercase outline-none focus:border-pencil/50"
        />
      </div>
    </div>
  );
}
