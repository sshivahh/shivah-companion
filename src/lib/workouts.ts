export type WorkoutSetDTO = { weight: number | null; reps: number | null };
export type WorkoutExerciseDTO = { name: string; sets: WorkoutSetDTO[] };
/** Session type in a push / pull / legs split (a Postgres enum in the database). */
export type WorkoutType = "push" | "pull" | "legs";

export const WORKOUT_TYPES: { id: WorkoutType; label: string; color: string }[] = [
  { id: "push", label: "Push", color: "#ffb36b" },
  { id: "pull", label: "Pull", color: "#8dcfff" },
  { id: "legs", label: "Legs", color: "#86e3a0" },
];

/** Colour for sessions without a type. */
export const UNTYPED_COLOR = "#c9aeff";

export const workoutType = (id: WorkoutType | null) => WORKOUT_TYPES.find((t) => t.id === id) ?? null;
export const isWorkoutType = (v: unknown): v is WorkoutType => WORKOUT_TYPES.some((t) => t.id === v);

export type WorkoutDTO = {
  id: string;
  date: string;
  type: WorkoutType | null;
  note: string | null;
  exercises: WorkoutExerciseDTO[];
};

export type ExerciseDTO = { id: string; name: string; group: string; uses: number };

/** Muscle groups for organising the exercise library. */
export const MUSCLE_GROUPS = [
  { id: "chest", label: "Chest" },
  { id: "back", label: "Back" },
  { id: "shoulders", label: "Shoulders" },
  { id: "arms", label: "Arms" },
  { id: "legs", label: "Legs" },
  { id: "core", label: "Core" },
  { id: "full-body", label: "Full body" },
  { id: "cardio", label: "Cardio" },
  { id: "other", label: "Other" },
] as const;

export const groupLabel = (id: string) => MUSCLE_GROUPS.find((g) => g.id === id)?.label ?? "Other";
export const isMuscleGroup = (id: string) => MUSCLE_GROUPS.some((g) => g.id === id);

/** Same exercise regardless of case or extra spaces. */
export const exerciseKey = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

/**
 * Ranks library matches for what's typed: names starting with it first,
 * then a word starting with it, then anywhere in the name.
 */
export function matchExercises<T extends { name: string }>(list: T[], query: string, limit = 8): T[] {
  const q = exerciseKey(query);
  if (!q) return [];
  const scored = list
    .map((e) => {
      const n = e.name.toLowerCase();
      const score = n.startsWith(q) ? 0 : n.split(/[\s-]+/).some((w) => w.startsWith(q)) ? 1 : n.includes(q) ? 2 : -1;
      return { e, score };
    })
    .filter((x) => x.score >= 0)
    .sort((a, b) => a.score - b.score || a.e.name.localeCompare(b.e.name));
  return scored.slice(0, limit).map((x) => x.e);
}

export const LIMITS = { exercises: 30, sets: 50, maxWeight: 2000, maxReps: 1000, name: 60, note: 1000 };

/** 22.5 → "22.5", 60 → "60" */
export function formatWeight(kg: number) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(kg);
}

/** "60 kg × 8", "× 12" (bodyweight), "60 kg" (no reps) */
export function formatSet(s: WorkoutSetDTO) {
  const w = s.weight != null ? `${formatWeight(s.weight)} kg` : "";
  const r = s.reps != null ? `× ${s.reps}` : "";
  return [w, r].filter(Boolean).join(" ") || "–";
}

export function workoutTotals(w: Pick<WorkoutDTO, "exercises">) {
  let sets = 0;
  let volume = 0;
  for (const e of w.exercises) {
    for (const s of e.sets) {
      sets++;
      if (s.weight != null && s.reps != null) volume += s.weight * s.reps;
    }
  }
  return { exercises: w.exercises.length, sets, volume: Math.round(volume) };
}

export const formatVolume = (kg: number) => `${new Intl.NumberFormat("en-US").format(kg)} kg`;

/** "incline DB press" → "Incline DB press" (only the first letter changes). */
export function capitalizeFirst(name: string) {
  const t = name.trim().replace(/\s+/g, " ");
  return t.charAt(0).toLocaleUpperCase() + t.slice(1);
}
