"use client";

import { useState, useTransition } from "react";
import { createExercise, deleteExercise, updateExercise } from "@/app/actions";
import { type ExerciseDTO, LIMITS, MUSCLE_GROUPS, matchExercises } from "@/lib/workouts";
import { useConfirm } from "./confirm-dialog";
import { IconChevron, IconLog } from "./icons";
import { Modal } from "./modal";

type EditorState = { mode: "new" } | { mode: "edit"; exercise: ExerciseDTO } | null;

export function ExerciseLibrary({ exercises }: { exercises: ExerciseDTO[] }) {
  const [query, setQuery] = useState("");
  const [editor, setEditor] = useState<EditorState>(null);

  const shown = query.trim() ? matchExercises(exercises, query, 500) : exercises;
  const groups = MUSCLE_GROUPS.map((g) => ({ ...g, items: shown.filter((e) => e.group === g.id) })).filter((g) => g.items.length);

  return (
    <div className="max-w-3xl">
      <div className="flex gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search ${exercises.length} exercises`}
          aria-label="Search exercises"
          className="min-w-0 flex-1 rounded-xl border border-rule bg-surface px-4 py-3 text-[17px] outline-none placeholder:text-pencil/70 focus:border-pencil/50"
        />
        <button
          type="button"
          onClick={() => setEditor({ mode: "new" })}
          className="flex shrink-0 items-center gap-1.5 rounded-xl bg-accent px-4 text-[15px] font-semibold whitespace-nowrap text-on-accent hover:opacity-90"
        >
          <IconLog className="h-4 w-4" />
          Add
        </button>
      </div>

      {groups.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-pencil/40 px-5 py-10 text-center">
          <p className="text-[17px] font-semibold">{query.trim() ? `No exercise matches “${query.trim()}”` : "No exercises yet"}</p>
          <button
            type="button"
            onClick={() => setEditor({ mode: "new" })}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-accent px-5 py-3 text-[15px] font-semibold text-on-accent hover:opacity-90"
          >
            <IconLog className="h-4 w-4" />
            Add exercise
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {groups.map((g) => (
            <section key={g.id} aria-labelledby={`group-${g.id}`}>
              <h2 id={`group-${g.id}`} className="mb-2 flex items-baseline gap-2 px-1 text-[15px] font-semibold">
                {g.label}
                <span className="font-normal text-pencil tabular-nums">{g.items.length}</span>
              </h2>
              <ul className="overflow-hidden rounded-2xl border border-rule bg-surface">
                {g.items.map((e, i) => (
                  <li key={e.id} className={i > 0 ? "border-t border-rule" : ""}>
                    <button
                      type="button"
                      onClick={() => setEditor({ mode: "edit", exercise: e })}
                      className="flex min-h-13 w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-rule/25"
                    >
                      <span className="min-w-0 flex-1 truncate text-[17px] font-semibold">{e.name}</span>
                      <span className="shrink-0 text-[13px] text-pencil tabular-nums">
                        {e.uses}×
                      </span>
                      <IconChevron className="h-4 w-4 shrink-0 text-pencil" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <Modal
        open={editor !== null}
        onClose={() => setEditor(null)}
        closeLabel="Cancel"
        title={editor?.mode === "edit" ? "Edit exercise" : "New exercise"}
      >
        {editor && (
          <ExerciseForm
            key={editor.mode === "edit" ? editor.exercise.id : "new"}
            exercise={editor.mode === "edit" ? editor.exercise : null}
            initialName={editor.mode === "new" ? query.trim() : ""}
            onDone={() => setEditor(null)}
          />
        )}
      </Modal>
    </div>
  );
}

function ExerciseForm({ exercise, initialName, onDone }: { exercise: ExerciseDTO | null; initialName: string; onDone: () => void }) {
  const [name, setName] = useState(exercise?.name ?? initialName);
  const [group, setGroup] = useState(exercise?.group ?? "other");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const renamed = exercise && name.trim() !== exercise.name;

  function save() {
    setError(null);
    start(async () => {
      try {
        const res = exercise ? await updateExercise(exercise.id, name, group) : await createExercise(name, group);
        if (res.error) return setError(res.error);
        onDone();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't save. Try again.");
      }
    });
  }

  const ask = useConfirm();

  async function remove() {
    if (!exercise) return;
    const ok = await ask({
      title: `Delete “${exercise.name}”?`,
      message: "It won't be suggested when you log workouts any more. Past workouts keep it.",
      confirmLabel: "Delete exercise",
    });
    if (!ok) return;
    start(async () => {
      await deleteExercise(exercise.id);
      onDone();
    });
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div>
        <label htmlFor="exercise-name" className="mb-2 block px-1 text-[15px] font-semibold text-pencil">
          Name
        </label>
        <input
          id="exercise-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={LIMITS.name}
          autoFocus={!exercise}
          autoCapitalize="words"
          placeholder="e.g. Incline dumbbell press"
          className="w-full rounded-xl border border-rule bg-surface px-4 py-3 text-[17px] outline-none placeholder:text-pencil/70 focus:border-pencil/50"
        />
        {renamed && exercise.uses > 0 && (
          <p className="mt-2 px-1 text-[13px] text-pencil">
            Also renames it in the {exercise.uses} past workout{exercise.uses === 1 ? "" : "s"} where you logged it.
          </p>
        )}
      </div>

      <fieldset>
        <legend className="mb-2 px-1 text-[15px] font-semibold text-pencil">Muscle group</legend>
        <div className="grid grid-cols-3 gap-2">
          {MUSCLE_GROUPS.map((g) => (
            <label
              key={g.id}
              className={`flex cursor-pointer items-center justify-center rounded-xl border px-2 py-2.5 text-[15px] font-semibold has-focus-visible:outline-2 has-focus-visible:outline-accent ${
                group === g.id ? "border-accent bg-accent text-on-accent" : "border-rule bg-surface hover:bg-paper"
              }`}
            >
              <input type="radio" name="group" value={g.id} checked={group === g.id} onChange={() => setGroup(g.id)} className="sr-only" />
              {g.label}
            </label>
          ))}
        </div>
      </fieldset>

      {error && (
        <p role="alert" className="px-1 text-[15px] text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      <div className="space-y-2">
        <button
          type="submit"
          disabled={pending || !name.trim()}
          className="w-full rounded-xl bg-accent py-3.5 text-[17px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-30"
        >
          {pending ? "Saving…" : exercise ? "Save changes" : "Add exercise"}
        </button>
        {exercise && (
          <button
            type="button"
            onClick={remove}
            disabled={pending}
            className="w-full rounded-xl py-3 text-[17px] font-semibold text-red-600 hover:bg-red-500/5 dark:text-red-400"
          >
            Delete exercise
          </button>
        )}
      </div>
    </form>
  );
}
