-- Session name becomes a fixed choice: push, pull or legs.
CREATE TYPE "WorkoutType" AS ENUM ('push', 'pull', 'legs');

ALTER TABLE "WorkoutSession" ADD COLUMN "type" "WorkoutType";

-- Keep the meaning of any existing names like "Push day" / "pull" / "Leg day".
UPDATE "WorkoutSession" SET "type" = CASE
  WHEN lower("title") LIKE 'push%' THEN 'push'::"WorkoutType"
  WHEN lower("title") LIKE 'pull%' THEN 'pull'::"WorkoutType"
  WHEN lower("title") LIKE 'leg%' THEN 'legs'::"WorkoutType"
  ELSE NULL
END
WHERE "title" IS NOT NULL;

ALTER TABLE "WorkoutSession" DROP COLUMN "title";
