"use client";

import { startTransition, useId, useState } from "react";
import { createExercise } from "@/app/actions";
import { capitalizeFirst, exerciseKey, groupLabel, matchExercises } from "@/lib/workouts";

type Option = { kind: "exercise"; name: string; group: string } | { kind: "new"; name: string };

/** Exercise name field with autocomplete from your library. */
export function ExerciseCombobox({
  value,
  onChange,
  onPick,
  library,
  recent,
  label,
  autoFocus,
}: {
  value: string;
  onChange: (name: string) => void;
  /** Called after an option is chosen (e.g. to move focus to the first set). */
  onPick: (name: string) => void;
  library: { name: string; group: string }[];
  /** Recently used names, shown before typing. */
  recent: string[];
  label: string;
  autoFocus?: boolean;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const byKey = new Map(library.map((e) => [exerciseKey(e.name), e]));
  const query = value.trim();
  let heading: string | null = null;
  let options: Option[];
  if (!query) {
    const fromRecent = recent.map((n) => byKey.get(exerciseKey(n)) ?? { name: n, group: "other" }).slice(0, 6);
    heading = fromRecent.length ? "Recent" : null;
    options = (fromRecent.length ? fromRecent : library.slice(0, 8)).map((e) => ({ kind: "exercise", ...e }));
  } else {
    options = matchExercises(library, query).map((e) => ({ kind: "exercise", ...e }));
    if (!byKey.has(exerciseKey(query))) options.push({ kind: "new", name: capitalizeFirst(query) });
  }
  const show = open && options.length > 0;

  function pick(o: Option) {
    onChange(o.name);
    setOpen(false);
    setActive(-1);
    onPick(o.name);
    // "Add as a new exercise" adds it to the library right away (under Other), so it shows up
    // in the other dropdowns and on the Exercises page without waiting for the workout to be saved.
    if (o.kind === "new") {
      startTransition(async () => {
        await createExercise(o.name, "other");
      });
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, options.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, -1));
    } else if (e.key === "Enter") {
      if (show && active >= 0) {
        e.preventDefault();
        pick(options[active]);
      } else if (query) {
        e.preventDefault();
        setOpen(false);
        onPick(query);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="relative min-w-0 flex-1">
      <input
        role="combobox"
        aria-label={label}
        aria-expanded={show}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={show && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        autoCapitalize="words"
        autoFocus={autoFocus}
        value={value}
        placeholder="Search or add an exercise"
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="w-full rounded-xl border border-transparent bg-transparent px-2 py-1.5 text-[19px] font-semibold outline-none placeholder:font-normal placeholder:text-pencil/70 focus:border-rule focus:bg-paper"
      />
      {show && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Exercises"
          className="absolute inset-x-0 top-full z-20 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-rule bg-surface py-1.5 shadow-xl shadow-black/10"
        >
          {heading && (
            <li role="presentation" className="px-3 pt-1 pb-1.5 text-[13px] font-semibold text-pencil">
              {heading}
            </li>
          )}
          {options.map((o, i) => (
            <li
              key={`${o.kind}-${o.name}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // Keep focus in the input so the list doesn't close before the tap registers.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(o)}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-[17px] ${i === active ? "bg-paper" : ""} ${
                o.kind === "new" ? "border-t border-rule" : ""
              }`}
            >
              {o.kind === "new" ? (
                <span className="min-w-0 truncate">
                  <span className="text-pencil">Add </span>
                  <span className="font-semibold">“{o.name}”</span>
                  <span className="text-pencil"> as a new exercise</span>
                </span>
              ) : (
                <>
                  <span className="min-w-0 truncate">
                    <Highlight text={o.name} query={query} />
                  </span>
                  <span className="shrink-0 text-[13px] text-pencil">{groupLabel(o.group)}</span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Bolds the part of the name that matches what was typed. */
function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim().toLowerCase();
  const i = q ? text.toLowerCase().indexOf(q) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <strong className="font-bold">{text.slice(i, i + q.length)}</strong>
      {text.slice(i + q.length)}
    </>
  );
}
