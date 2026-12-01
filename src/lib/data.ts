import "server-only";
import { connection } from "next/server";
import { db } from "./db";
import { requirePageAuth } from "./auth";
import { todayYmd } from "./dates";
import { type ExerciseDTO, type WorkoutDTO, exerciseKey } from "./workouts";

export type StudentDTO = { id: string; name: string; color: string; archived: boolean };
export type SessionDTO = { id: string; date: string; time: string | null; studentId: string; note: string | null };

const studentSelect = { id: true, name: true, color: true, archived: true } as const;

export async function getStudents({ includeArchived = false } = {}): Promise<StudentDTO[]> {
  await connection();
  await requirePageAuth();
  return db.student.findMany({
    where: includeArchived ? undefined : { archived: false },
    orderBy: [{ archived: "asc" }, { createdAt: "asc" }],
    select: studentSelect,
  });
}

export async function getSessionsBetween(start: string, end: string): Promise<SessionDTO[]> {
  await connection();
  await requirePageAuth();
  return db.session.findMany({
    where: { date: { gte: start, lte: end } },
    orderBy: [{ date: "asc" }, { time: "asc" }, { createdAt: "asc" }],
    select: { id: true, date: true, time: true, studentId: true, note: true },
  });
}

export async function getTotals() {
  await connection();
  await requirePageAuth();
  const rows = await db.session.groupBy({ by: ["studentId"], _count: { _all: true } });
  return Object.fromEntries(rows.map((r) => [r.studentId, r._count._all])) as Record<string, number>;
}

/** Today's date in the app timezone, evaluated per request. */
export async function getToday() {
  await connection();
  await requirePageAuth();
  return todayYmd();
}

export type TransactionDTO = {
  id: string;
  date: string;
  type: "income" | "expense";
  amount: number;
  category: string;
  note: string | null;
};

export async function getTransactionsBetween(start: string, end: string): Promise<TransactionDTO[]> {
  await connection();
  await requirePageAuth();
  const rows = await db.transaction.findMany({
    where: { date: { gte: start, lte: end } },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    select: { id: true, date: true, type: true, amount: true, category: true, note: true },
  });
  return rows.map((r) => ({ ...r, type: r.type === "income" ? "income" : "expense" }));
}

// ---------- Workouts ----------

const workoutSelect = {
  id: true,
  date: true,
  type: true,
  note: true,
  exercises: {
    orderBy: { position: "asc" },
    select: { name: true, sets: { orderBy: { position: "asc" }, select: { weight: true, reps: true } } },
  },
} as const;

export async function getWorkoutsBetween(start: string, end: string): Promise<WorkoutDTO[]> {
  await connection();
  await requirePageAuth();
  return db.workoutSession.findMany({
    where: { date: { gte: start, lte: end } },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    select: workoutSelect,
  });
}

export async function getWorkout(id: string): Promise<WorkoutDTO | null> {
  await connection();
  await requirePageAuth();
  return db.workoutSession.findUnique({ where: { id }, select: workoutSelect });
}

/** Exercise names you've used, most recent first (for quick picking). */
export async function getRecentExerciseNames(limit = 12): Promise<string[]> {
  await connection();
  await requirePageAuth();
  const rows = await db.workoutExercise.findMany({
    orderBy: { session: { date: "desc" } },
    select: { name: true },
    take: 200,
  });
  const out: string[] = [];
  for (const r of rows) {
    if (out.length >= limit) break;
    if (!out.some((n) => n.toLowerCase() === r.name.toLowerCase())) out.push(r.name);
  }
  return out;
}

/** The exercise library with how often each one has been logged. */
export async function getExercises(): Promise<ExerciseDTO[]> {
  await connection();
  await requirePageAuth();
  const [library, used] = await Promise.all([
    db.exercise.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, key: true, group: true } }),
    db.workoutExercise.groupBy({ by: ["name"], _count: { _all: true } }),
  ]);
  const uses = new Map<string, number>();
  for (const u of used) {
    const k = exerciseKey(u.name);
    uses.set(k, (uses.get(k) ?? 0) + u._count._all);
  }
  return library.map((e) => ({ id: e.id, name: e.name, group: e.group, uses: uses.get(e.key) ?? 0 }));
}
