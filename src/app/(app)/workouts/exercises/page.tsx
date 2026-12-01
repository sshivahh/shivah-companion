import { ExerciseLibrary } from "@/components/exercise-library";
import { getExercises } from "@/lib/data";

export default async function ExercisesPage() {
  const exercises = await getExercises();
  return <ExerciseLibrary exercises={exercises} />;
}
