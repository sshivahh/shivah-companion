"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { endSession, getAccount, requireAuth, startSession } from "@/lib/auth";
import { MIN_PASSWORD_LENGTH, hashPassword, verifyPassword } from "@/lib/password";
import { isYmd } from "@/lib/dates";
import { STUDENT_COLORS } from "@/lib/colors";
import { isTime } from "@/lib/lessons";
import { MAX_AMOUNT, isCategory, type MoneyType } from "@/lib/money";
import { LIMITS as WL, capitalizeFirst, exerciseKey, isMuscleGroup, isWorkoutType } from "@/lib/workouts";

// After a save, re-render only what depends on the changed data (less server work per save).
// Lessons and students feed the shared app layout (lesson dialog), so they refresh everything.
const refresh = () => revalidatePath("/", "layout");
const refreshMoney = () => {
  revalidatePath("/money");
  revalidatePath("/"); // dashboard money card
};
const refreshWorkouts = () => revalidatePath("/workouts", "layout");

function cleanName(v: unknown) {
  const name = String(v ?? "").trim().slice(0, 40);
  if (!name) throw new Error("Name is required");
  return name;
}

function cleanColor(v: unknown) {
  const c = String(v ?? "");
  return STUDENT_COLORS.includes(c) ? c : STUDENT_COLORS[0];
}

type LessonInput = { date: string; time: string | null; studentIds: string[]; note?: string | null };

const MAX_NOTE = 2000;

function cleanLesson(input: LessonInput) {
  if (!isYmd(input.date)) throw new Error("Pick a valid date");
  const time = input.time ? input.time : null;
  if (time !== null && !isTime(time)) throw new Error("Pick a valid time");
  const studentIds = [...new Set(input.studentIds)];
  if (studentIds.length === 0) throw new Error("Pick at least one student");
  const note = (input.note ?? "").trim();
  if (note.length > MAX_NOTE) throw new Error(`Keep the note under ${MAX_NOTE} characters`);
  return { date: input.date, time, studentIds, note: note || null };
}

type Db = Pick<typeof db, "session">;

/**
 * Adds a row for each student not already logged at this date/time, in two queries
 * however many students there are. (A plain skipDuplicates wouldn't work: rows
 * without a time are never treated as duplicates by Postgres.)
 */
async function addMissingSessions(tx: Db, { date, time, studentIds, note }: ReturnType<typeof cleanLesson>) {
  const existing = await tx.session.findMany({ where: { date, time, studentId: { in: studentIds } }, select: { studentId: true } });
  const have = new Set(existing.map((r) => r.studentId));
  const missing = studentIds.filter((id) => !have.has(id));
  if (missing.length) await tx.session.createMany({ data: missing.map((studentId) => ({ studentId, date, time, note })) });
}

// A lesson's note is stored on every student's row for that date/time.
async function insertLesson(lesson: ReturnType<typeof cleanLesson>) {
  await addMissingSessions(db, lesson);
  if (lesson.note) await db.session.updateMany({ where: { date: lesson.date, time: lesson.time }, data: { note: lesson.note } });
}

/** Logs one lesson: a session for each student at this date and time. */
export async function logLesson(input: LessonInput) {
  await requireAuth();
  await insertLesson(cleanLesson(input));
  refresh();
}

/** Replaces the lesson at `previous` date/time with the new details. */
export async function updateLesson(previous: { date: string; time: string | null }, input: LessonInput) {
  await requireAuth();
  const next = cleanLesson(input);
  await db.$transaction(async (tx) => {
    await tx.session.deleteMany({ where: { date: previous.date, time: previous.time } });
    await addMissingSessions(tx, next);
    await tx.session.updateMany({ where: { date: next.date, time: next.time }, data: { note: next.note } });
  });
  refresh();
}

export async function deleteLesson(lesson: { date: string; time: string | null }) {
  await requireAuth();
  await db.session.deleteMany({ where: { date: lesson.date, time: lesson.time } });
  refresh();
}

export async function createStudent(name: string, color: string) {
  await requireAuth();
  await db.student.create({ data: { name: cleanName(name), color: cleanColor(color) } });
  refresh();
}

export async function updateStudent(id: string, name: string, color: string) {
  await requireAuth();
  await db.student.update({ where: { id }, data: { name: cleanName(name), color: cleanColor(color) } });
  refresh();
}

export async function setStudentArchived(id: string, archived: boolean) {
  await requireAuth();
  await db.student.update({ where: { id }, data: { archived } });
  refresh();
}

export async function deleteStudent(id: string) {
  await requireAuth();
  await db.student.delete({ where: { id } });
  refresh();
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function login(_prev: { error?: string } | undefined, formData: FormData) {
  const password = String(formData.get("password") ?? "");
  let account = await getAccount();

  // First run on a fresh database: accept APP_INITIAL_PASSWORD once and store it hashed.
  const initial = process.env.APP_INITIAL_PASSWORD;
  if (!account && initial && password === initial) {
    account = await db.account.create({ data: { id: 1, passwordHash: await hashPassword(initial) } });
  }
  if (!account) return { error: "No password is set up yet. Run npm run set-password on the server." };

  if (!(await verifyPassword(password, account.passwordHash))) {
    await pause(600); // slow down guessing
    return { error: "That password isn't right. Try again." };
  }
  await startSession(account.passwordHash);
  redirect("/");
}

export async function logout() {
  await endSession();
  redirect("/login");
}

type PasswordState = { error?: string; ok?: boolean } | undefined;

export async function changePassword(_prev: PasswordState, formData: FormData): Promise<PasswordState> {
  await requireAuth();
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const account = await getAccount();
  if (!account) return { error: "No account found." };

  if (!(await verifyPassword(current, account.passwordHash))) {
    await pause(600);
    return { error: "Your current password isn't right." };
  }
  if (next.length < MIN_PASSWORD_LENGTH) return { error: `Use at least ${MIN_PASSWORD_LENGTH} characters for the new password.` };
  if (next !== confirm) return { error: "The new passwords don't match." };
  if (next === current) return { error: "The new password is the same as the current one." };

  const passwordHash = await hashPassword(next);
  await db.account.update({ where: { id: 1 }, data: { passwordHash } });
  await startSession(passwordHash); // keep this device signed in; other devices are signed out
  return { ok: true };
}

// ---------- Money ----------

type TransactionInput = { date: string; type: string; amount: number; category: string; note?: string | null };

function cleanTransaction(input: TransactionInput) {
  if (!isYmd(input.date)) throw new Error("Pick a valid date");
  if (input.type !== "income" && input.type !== "expense") throw new Error("Choose money in or money out");
  const type = input.type as MoneyType;
  const amount = Math.round(Number(input.amount));
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter an amount above zero");
  if (amount > MAX_AMOUNT) throw new Error("That amount is too large");
  if (!isCategory(type, input.category)) throw new Error("Pick a category");
  const note = (input.note ?? "").trim().slice(0, 500) || null;
  return { date: input.date, type, amount, category: input.category, note };
}

/** Creates a transaction, or updates it when `id` is given. */
export async function saveTransaction(input: TransactionInput, id?: string) {
  await requireAuth();
  const data = cleanTransaction(input);
  if (id) await db.transaction.update({ where: { id }, data });
  else await db.transaction.create({ data });
  refreshMoney();
}

export async function deleteTransaction(id: string) {
  await requireAuth();
  await db.transaction.delete({ where: { id } });
  refreshMoney();
}

// ---------- Workouts ----------

type WorkoutInput = {
  date: string;
  type?: string | null;
  note?: string | null;
  exercises: { name: string; sets: { weight: number | null; reps: number | null }[] }[];
};

function cleanWorkout(input: WorkoutInput) {
  if (!isYmd(input.date)) throw new Error("Pick a valid date");
  if (input.type != null && !isWorkoutType(input.type)) throw new Error("Pick push, pull or legs");
  const type = isWorkoutType(input.type) ? input.type : null;
  const note = (input.note ?? "").trim().slice(0, WL.note) || null;
  if (input.exercises.length > WL.exercises) throw new Error(`Keep it under ${WL.exercises} exercises`);

  const num = (v: unknown, max: number, int: boolean) => {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0 || n > max) throw new Error("Check the weights and reps");
    return int ? Math.round(n) : Math.round(n * 100) / 100;
  };

  const exercises = input.exercises.map((e) => {
    const name = capitalizeFirst(String(e.name ?? "")).slice(0, WL.name);
    if (!name) throw new Error("Give every exercise a name");
    if (e.sets.length > WL.sets) throw new Error(`Keep it under ${WL.sets} sets per exercise`);
    const sets = e.sets
      .map((s) => ({ weight: num(s.weight, WL.maxWeight, false), reps: num(s.reps, WL.maxReps, true) }))
      .filter((s) => s.weight !== null || s.reps !== null); // drop completely empty sets
    return { name, sets };
  });
  return { date: input.date, type, note, exercises };
}

type Result<T = object> = ({ error?: undefined } & T) | { error: string };

/** Expected problems (bad input, duplicates) come back as { error } so the message survives production builds. */
const asError = (e: unknown) => ({ error: e instanceof Error ? e.message : "Something went wrong. Try again." });

/** Creates or replaces a workout with all its exercises and sets. */
export async function saveWorkout(input: WorkoutInput, id?: string): Promise<Result<{ id: string }>> {
  await requireAuth();
  let w: ReturnType<typeof cleanWorkout>;
  try {
    w = cleanWorkout(input);
  } catch (e) {
    return asError(e);
  }
  const exercises = {
    create: w.exercises.map((e, i) => ({
      name: e.name,
      position: i,
      sets: { create: e.sets.map((s, j) => ({ position: j, weight: s.weight, reps: s.reps })) },
    })),
  };
  const saved = await db.$transaction(async (tx) => {
    if (id) {
      await tx.workoutExercise.deleteMany({ where: { sessionId: id } });
      return tx.workoutSession.update({ where: { id }, data: { date: w.date, type: w.type, note: w.note, exercises } });
    }
    return tx.workoutSession.create({ data: { date: w.date, type: w.type, note: w.note, exercises } });
  });
  // New names typed while logging join the library (under "Other") so they autocomplete next time.
  await db.exercise.createMany({
    data: w.exercises.map((e) => ({ name: e.name, key: exerciseKey(e.name), group: "other" })),
    skipDuplicates: true,
  });
  refreshWorkouts();
  return { id: saved.id };
}

export async function deleteWorkout(id: string) {
  await requireAuth();
  await db.workoutSession.delete({ where: { id } });
  refreshWorkouts();
}

// ---------- Exercise library ----------

function cleanExercise(name: string, group: string) {
  const clean = capitalizeFirst(String(name ?? "")).slice(0, WL.name);
  if (!clean) throw new Error("Give the exercise a name");
  if (!isMuscleGroup(group)) throw new Error("Pick a muscle group");
  return { name: clean, key: exerciseKey(clean), group };
}

export async function createExercise(name: string, group: string): Promise<Result> {
  await requireAuth();
  let e: ReturnType<typeof cleanExercise>;
  try {
    e = cleanExercise(name, group);
  } catch (err) {
    return asError(err);
  }
  if (await db.exercise.findUnique({ where: { key: e.key } })) return { error: `"${e.name}" is already in your exercises` };
  await db.exercise.create({ data: e });
  refreshWorkouts();
  return {};
}

/** Renaming also updates past workouts that used the old name. */
export async function updateExercise(id: string, name: string, group: string): Promise<Result> {
  await requireAuth();
  let e: ReturnType<typeof cleanExercise>;
  try {
    e = cleanExercise(name, group);
  } catch (err) {
    return asError(err);
  }
  const current = await db.exercise.findUnique({ where: { id } });
  if (!current) return { error: "That exercise no longer exists" };
  const clash = await db.exercise.findUnique({ where: { key: e.key } });
  if (clash && clash.id !== id) return { error: `"${e.name}" is already in your exercises` };
  await db.$transaction([
    db.exercise.update({ where: { id }, data: e }),
    db.workoutExercise.updateMany({ where: { name: { equals: current.name, mode: "insensitive" } }, data: { name: e.name } }),
  ]);
  refreshWorkouts();
  return {};
}

/** Removes it from the library only; past workouts keep the name. */
export async function deleteExercise(id: string) {
  await requireAuth();
  await db.exercise.delete({ where: { id } });
  refreshWorkouts();
}
