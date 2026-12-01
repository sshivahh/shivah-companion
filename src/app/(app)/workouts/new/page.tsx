import { WorkoutEditor } from "@/components/workout-editor";
import { getExercises, getRecentExerciseNames, getToday } from "@/lib/data";
import { isYmd } from "@/lib/dates";

export default async function NewWorkoutPage({ searchParams }: PageProps<"/workouts/new">) {
  const { d } = await searchParams;
  const today = await getToday();
  const [library, recent] = await Promise.all([getExercises(), getRecentExerciseNames(6)]);
  return <WorkoutEditor workout={null} date={isYmd(d) ? d : today} today={today} library={library} recent={recent} />;
}
