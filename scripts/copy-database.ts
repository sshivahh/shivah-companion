// Copies all data from one Postgres database to another (e.g. moving regions).
// The target must already have the tables: run `prisma migrate deploy` against it first.
//
// Usage:
//   SOURCE_DATABASE_URL="postgres://…old…" TARGET_DATABASE_URL="postgres://…new…" npm run copy-database
//
// Safe by default: it stops if the target already has lessons, money or workouts,
// so it can't double-copy. Rows keep their ids and timestamps.
import "dotenv/config";
import { createPrismaClient } from "../src/lib/prisma-client";

async function main() {
  const sourceUrl = process.env.SOURCE_DATABASE_URL;
  const targetUrl = process.env.TARGET_DATABASE_URL;
  if (!sourceUrl || !targetUrl) throw new Error("Set SOURCE_DATABASE_URL and TARGET_DATABASE_URL");
  if (sourceUrl === targetUrl) throw new Error("Source and target are the same database");

  const src = createPrismaClient(sourceUrl);
  const dst = createPrismaClient(targetUrl);

  const already = (await dst.session.count()) + (await dst.transaction.count()) + (await dst.workoutSession.count()) + (await dst.student.count());
  if (already > 0) throw new Error(`Target already has data (${already} rows). Not copying, to avoid duplicates.`);

  // Read everything first.
  const [students, sessions, accounts, transactions, exercises, workouts, workoutExercises, workoutSets] = await Promise.all([
    src.student.findMany(),
    src.session.findMany(),
    src.account.findMany(),
    src.transaction.findMany(),
    src.exercise.findMany(),
    src.workoutSession.findMany(),
    src.workoutExercise.findMany(),
    src.workoutSet.findMany(),
  ]);

  // Write in dependency order, in one transaction (all or nothing).
  await dst.$transaction(async (tx) => {
    await tx.exercise.deleteMany(); // replace the target's starter list with yours (including renames)
    await tx.student.createMany({ data: students });
    await tx.session.createMany({ data: sessions });
    await tx.account.createMany({ data: accounts });
    await tx.transaction.createMany({ data: transactions });
    await tx.exercise.createMany({ data: exercises });
    await tx.workoutSession.createMany({ data: workouts });
    await tx.workoutExercise.createMany({ data: workoutExercises });
    await tx.workoutSet.createMany({ data: workoutSets });
  });

  // Verify counts match table by table.
  const tables = ["student", "session", "account", "transaction", "exercise", "workoutSession", "workoutExercise", "workoutSet"] as const;
  let ok = true;
  for (const t of tables) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const [a, b] = await Promise.all([(src as any)[t].count(), (dst as any)[t].count()]);
    if (a !== b) ok = false;
    console.log(`${t.padEnd(16)} source ${String(a).padStart(4)}   target ${String(b).padStart(4)}   ${a === b ? "✓" : "✗ MISMATCH"}`);
  }
  console.log(ok ? "\nAll tables match." : "\nSome tables don't match. Don't switch yet.");
  await Promise.all([src.$disconnect(), dst.$disconnect()]);
  if (!ok) process.exit(1);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
