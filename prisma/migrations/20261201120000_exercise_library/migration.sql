-- CreateTable
CREATE TABLE "Exercise" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "group" TEXT NOT NULL DEFAULT 'other',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Exercise_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Exercise_key_key" ON "Exercise"("key");


-- Starter exercises (editable in the app)
INSERT INTO "Exercise" ("id", "name", "key", "group") VALUES
  ('ex-bench-press', 'Bench press', 'bench press', 'chest'),
  ('ex-incline-bench-press', 'Incline bench press', 'incline bench press', 'chest'),
  ('ex-dumbbell-bench-press', 'Dumbbell bench press', 'dumbbell bench press', 'chest'),
  ('ex-chest-fly', 'Chest fly', 'chest fly', 'chest'),
  ('ex-push-up', 'Push-up', 'push-up', 'chest'),
  ('ex-deadlift', 'Deadlift', 'deadlift', 'back'),
  ('ex-barbell-row', 'Barbell row', 'barbell row', 'back'),
  ('ex-pull-up', 'Pull-up', 'pull-up', 'back'),
  ('ex-lat-pulldown', 'Lat pulldown', 'lat pulldown', 'back'),
  ('ex-seated-cable-row', 'Seated cable row', 'seated cable row', 'back'),
  ('ex-overhead-press', 'Overhead press', 'overhead press', 'shoulders'),
  ('ex-lateral-raise', 'Lateral raise', 'lateral raise', 'shoulders'),
  ('ex-face-pull', 'Face pull', 'face pull', 'shoulders'),
  ('ex-dumbbell-curl', 'Dumbbell curl', 'dumbbell curl', 'arms'),
  ('ex-hammer-curl', 'Hammer curl', 'hammer curl', 'arms'),
  ('ex-tricep-pushdown', 'Tricep pushdown', 'tricep pushdown', 'arms'),
  ('ex-skull-crusher', 'Skull crusher', 'skull crusher', 'arms'),
  ('ex-squat', 'Squat', 'squat', 'legs'),
  ('ex-front-squat', 'Front squat', 'front squat', 'legs'),
  ('ex-leg-press', 'Leg press', 'leg press', 'legs'),
  ('ex-romanian-deadlift', 'Romanian deadlift', 'romanian deadlift', 'legs'),
  ('ex-lunge', 'Lunge', 'lunge', 'legs'),
  ('ex-leg-curl', 'Leg curl', 'leg curl', 'legs'),
  ('ex-leg-extension', 'Leg extension', 'leg extension', 'legs'),
  ('ex-calf-raise', 'Calf raise', 'calf raise', 'legs'),
  ('ex-plank', 'Plank', 'plank', 'core'),
  ('ex-hanging-leg-raise', 'Hanging leg raise', 'hanging leg raise', 'core'),
  ('ex-cable-crunch', 'Cable crunch', 'cable crunch', 'core')
ON CONFLICT ("key") DO NOTHING;

-- Exercises already used in logged workouts
INSERT INTO "Exercise" ("id", "name", "key", "group")
SELECT 'ex-' || md5(lower(trim(name))), min(trim(name)), lower(trim(name)), 'other'
FROM "WorkoutExercise"
GROUP BY lower(trim(name))
ON CONFLICT ("key") DO NOTHING;
