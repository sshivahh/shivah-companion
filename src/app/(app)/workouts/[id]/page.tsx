import { notFound } from "next/navigation";
import { WorkoutEditor } from "@/components/workout-editor";
import { getExercises, getRecentExerciseNames, getToday, getWorkout } from "@/lib/data";

export default async function EditWorkoutPage({ params }: PageProps<"/workouts/[id]">) {
  const { id } = await params;
  const today = await getToday();
  const [workout, library, recent] = await Promise.all([getWorkout(id), getExercises(), getRecentExerciseNames(6)]);
  if (!workout) notFound();
  return <WorkoutEditor key={workout.id} workout={workout} date={workout.date} today={today} library={library} recent={recent} />;
}
