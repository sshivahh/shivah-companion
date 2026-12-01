"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteWorkout, saveWorkout } from "@/app/actions";
import { EN_DAYS, EN_MONTHS, parseYmd, relativeLabel, weekday } from "@/lib/dates";
import {
  type ExerciseDTO,
  LIMITS,
  WORKOUT_TYPES,
  type WorkoutDTO,
  type WorkoutType,
  formatVolume,
  formatWeight,
  workoutTotals,
} from "@/lib/workouts";
import { useConfirm } from "./confirm-dialog";
import { DatePicker } from "./date-picker";
import { ExerciseCombobox } from "./exercise-combobox";
import { IconLog, IconX } from "./icons";

type SetRow = { key: string; weight: string; reps: string };
type ExerciseRow = { key: string; name: string; sets: SetRow[] };

// Plain keys (crypto.randomUUID isn't available on http:// LAN testing).
let n = 0;
const key = () => `k${Date.now().toString(36)}${(n++).toString(36)}`;

const toRows = (w: WorkoutDTO | null): ExerciseRow[] =>
  (w?.exercises ?? []).map((e) => ({
    key: key(),
    name: e.name,
    sets: e.sets.map((s) => ({ key: key(), weight: s.weight == null ? "" : formatWeight(s.weight), reps: s.reps == null ? "" : String(s.reps) })),
  }));

/** "22,5" or "22.5" → 22.5; "" → null */
const parseNum = (v: string) => {
  const t = v.trim().replace(",", ".");
  if (!t) return null;
  const x = Number(t);
  return Number.isFinite(x) ? x : NaN;
};

export function WorkoutEditor({
  workout,
  date: initialDate,
  today,
  library,
  recent,
}: {
  workout: WorkoutDTO | null;
  date: string;
  today: string;
  /** Your exercise library, for autocomplete. */
  library: ExerciseDTO[];
  /** Recently used exercise names, shown before typing. */
  recent: string[];
}) {
  const router = useRouter();
  const [date, setDate] = useState(workout?.date ?? initialDate);
  const [type, setType] = useState<WorkoutType | null>(workout?.type ?? null);
  const [note, setNote] = useState(workout?.note ?? "");
  const [exercises, setExercises] = useState<ExerciseRow[]>(() => toRows(workout));
  const [dateOpen, setDateOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();


  const update = (k: string, fn: (e: ExerciseRow) => ExerciseRow) => setExercises((list) => list.map((e) => (e.key === k ? fn(e) : e)));

  function addExercise(name = "") {
    if (exercises.length >= LIMITS.exercises) return;
    setExercises((list) => [...list, { key: key(), name, sets: [{ key: key(), weight: "", reps: "" }] }]);
  }

  function addSet(k: string) {
    update(k, (e) => {
      if (e.sets.length >= LIMITS.sets) return e;
      const last = e.sets[e.sets.length - 1];
      // Copy the previous set so you usually only change one number.
      return { ...e, sets: [...e.sets, { key: key(), weight: last?.weight ?? "", reps: last?.reps ?? "" }] };
    });
  }

  const parsed = exercises.map((e) => ({
    name: e.name,
    sets: e.sets.map((s) => ({ weight: parseNum(s.weight), reps: parseNum(s.reps) })),
  }));
  const totals = workoutTotals({
    exercises: parsed.map((e) => ({ ...e, sets: e.sets.filter((s) => s.weight !== null || s.reps !== null).map((s) => ({ weight: Number.isNaN(s.weight) ? null : s.weight, reps: Number.isNaN(s.reps) ? null : s.reps })) })),
  });

  function save() {
    setError(null);
    if (parsed.some((e) => e.sets.some((s) => Number.isNaN(s.weight) || Number.isNaN(s.reps)))) {
      setError("Some weights or reps aren't numbers. Check the highlighted sets.");
      return;
    }
    start(async () => {
      try {
        const res = await saveWorkout({ date, type, note, exercises: parsed }, workout?.id);
        if (res.error) return setError(res.error);
        router.push(`/workouts?d=${date}`);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't save. Try again.");
      }
    });
  }

  const ask = useConfirm();

  async function remove() {
    if (!workout) return;
    const ok = await ask({
      title: "Delete this workout?",
      message: "All its exercises and sets will be removed. This can't be undone.",
      confirmLabel: "Delete workout",
    });
    if (!ok) return;
    start(async () => {
      await deleteWorkout(workout.id);
      router.push(`/workouts?d=${workout.date}`);
    });
  }

  const { d, m } = parseYmd(date);
  const rel = relativeLabel(date, today);
  const dateLabel = `${["Today", "Yesterday", "Tomorrow"].includes(rel) ? rel : EN_DAYS[weekday(date)]}, ${d} ${EN_MONTHS[m - 1]}`;
  const input = "rounded-xl border border-rule bg-paper px-3 text-[17px] outline-none focus:border-pencil/50";

  return (
    <div className="max-w-2xl pb-32">
      {/* Date + name */}
      <section className="overflow-hidden rounded-2xl border border-rule bg-surface">
        <button
          type="button"
          aria-expanded={dateOpen}
          onClick={() => setDateOpen(!dateOpen)}
          className="flex min-h-13 w-full items-center justify-between gap-3 px-4 text-left text-[17px]"
        >
          <span>Date</span>
          <span className="font-semibold">{dateLabel}</span>
        </button>
        {dateOpen && (
          <div className="border-t border-rule">
            <DatePicker
              value={date}
              today={today}
              onChange={(v) => {
                setDate(v);
                setDateOpen(false);
              }}
            />
          </div>
        )}
        {/* Session type: one of push / pull / legs. Tap the selected one again to clear it. */}
        <div className="flex items-center justify-between gap-3 border-t border-rule px-4 py-2.5">
          <span id="workout-type-label" className="text-[17px]">
            Type
          </span>
          <div role="radiogroup" aria-labelledby="workout-type-label" className="flex gap-1.5">
            {WORKOUT_TYPES.map((t) => {
              const on = type === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setType(on ? null : t.id)}
                  className={`rounded-full border px-4 py-1.5 text-[15px] font-semibold transition-colors ${
                    on ? "border-transparent text-mark-ink" : "border-rule text-pencil hover:bg-paper hover:text-ink"
                  }`}
                  style={on ? { background: t.color } : undefined}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Exercises */}
      <div className="mt-6 space-y-4">
        {exercises.map((e, i) => (
          <section key={e.key} className="rounded-2xl border border-rule bg-surface p-4" aria-label={e.name || `Exercise ${i + 1}`}>
            <div className="flex items-center gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-paper text-[15px] font-bold text-pencil tabular-nums">
                {i + 1}
              </span>
              <ExerciseCombobox
                value={e.name}
                onChange={(name) => update(e.key, (x) => ({ ...x, name: name.slice(0, LIMITS.name) }))}
                // After choosing, jump to the first set's weight so you can keep typing.
                onPick={() => requestAnimationFrame(() => document.getElementById(`set-${e.key}-0-kg`)?.focus())}
                library={library}
                recent={recent}
                label={`Exercise ${i + 1} name`}
                autoFocus={!e.name && i === exercises.length - 1}
              />
              <button
                type="button"
                onClick={() => setExercises((list) => list.filter((x) => x.key !== e.key))}
                aria-label={`Remove ${e.name || `exercise ${i + 1}`}`}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-pencil hover:bg-paper hover:text-ink"
              >
                <IconX className="h-5 w-5" />
              </button>
            </div>

            {/* Sets */}
            <div className="mt-4">
              <div className="grid grid-cols-[2.5rem_1fr_1fr_2.25rem] gap-2 px-1 pb-1.5 text-[13px] font-semibold text-pencil">
                <span>Set</span>
                <span>kg</span>
                <span>Reps</span>
                <span />
              </div>
              <ul className="space-y-2">
                {e.sets.map((s, j) => {
                  const bad = Number.isNaN(parseNum(s.weight)) || Number.isNaN(parseNum(s.reps));
                  return (
                    <li key={s.key} className="grid grid-cols-[2.5rem_1fr_1fr_2.25rem] items-center gap-2">
                      <span className="pl-1 text-[17px] font-semibold text-pencil tabular-nums">{j + 1}</span>
                      <input
                        id={`set-${e.key}-${j}-kg`}
                        value={s.weight}
                        onChange={(ev) => update(e.key, (x) => ({ ...x, sets: x.sets.map((y) => (y.key === s.key ? { ...y, weight: ev.target.value } : y)) }))}
                        inputMode="decimal"
                        placeholder="–"
                        aria-label={`Set ${j + 1} weight in kg`}
                        aria-invalid={bad}
                        className={`${input} h-11 min-w-0 tabular-nums ${bad ? "border-red-500" : ""}`}
                      />
                      <input
                        value={s.reps}
                        onChange={(ev) => update(e.key, (x) => ({ ...x, sets: x.sets.map((y) => (y.key === s.key ? { ...y, reps: ev.target.value } : y)) }))}
                        inputMode="numeric"
                        placeholder="–"
                        aria-label={`Set ${j + 1} reps`}
                        aria-invalid={bad}
                        className={`${input} h-11 min-w-0 tabular-nums ${bad ? "border-red-500" : ""}`}
                      />
                      <button
                        type="button"
                        onClick={() => update(e.key, (x) => ({ ...x, sets: x.sets.filter((y) => y.key !== s.key) }))}
                        aria-label={`Remove set ${j + 1}`}
                        className="grid h-9 w-9 place-items-center rounded-full text-pencil hover:bg-paper hover:text-ink"
                      >
                        <IconX className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                onClick={() => addSet(e.key)}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-pencil/40 py-2.5 text-[15px] font-semibold hover:bg-paper"
              >
                <IconLog className="h-4 w-4" />
                Add set
              </button>
            </div>
          </section>
        ))}

        <button
          type="button"
          onClick={() => addExercise()}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-accent py-4 text-[17px] font-semibold text-on-accent hover:opacity-90"
        >
          <IconLog className="h-5 w-5" />
          {exercises.length ? "Add another exercise" : "Add exercise"}
        </button>
      </div>

      {/* Note */}
      <div className="mt-6">
        <label htmlFor="workout-note" className="mb-2 block px-1 text-[15px] font-semibold text-pencil">
          Notes
        </label>
        <textarea
          id="workout-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={LIMITS.note}
          rows={3}
          placeholder="How it felt, what to change next time"
          className="block w-full resize-y rounded-2xl border border-rule bg-surface px-4 py-3 text-[17px] outline-none placeholder:text-pencil/70 focus:border-pencil/50"
        />
      </div>

      {/* Save bar */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-surface/95 backdrop-blur-xl lg:left-64">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 pt-3 md:px-8 lg:mx-0 lg:max-w-none">
          <div className="min-w-0 flex-1">
            {error ? (
              <p role="alert" className="text-[13px] text-red-600 dark:text-red-400">
                {error}
              </p>
            ) : (
              <p className="truncate text-[13px] text-pencil tabular-nums">
                {totals.exercises} exercise{totals.exercises === 1 ? "" : "s"}, {totals.sets} set{totals.sets === 1 ? "" : "s"}
                {totals.volume > 0 && `, ${formatVolume(totals.volume)}`}
              </p>
            )}
          </div>
          {workout && (
            <button type="button" onClick={remove} disabled={pending} className="rounded-xl px-3 py-3 text-[15px] font-semibold text-red-600 hover:bg-red-500/5 dark:text-red-400">
              Delete
            </button>
          )}
          <button
            type="button"
            onClick={save}
            disabled={pending || exercises.length === 0}
            className="rounded-xl bg-accent px-6 py-3 text-[17px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-30"
          >
            {pending ? "Saving…" : "Save workout"}
          </button>
        </div>
      </div>
    </div>
  );
}
