import { WorkoutsView } from "@/components/workouts-view";
import { getToday, getWorkoutsBetween } from "@/lib/data";
import { addDays, isMonthKey, isYmd, monthKey, monthRange, weekStart } from "@/lib/dates";

export default async function WorkoutsPage({ searchParams }: PageProps<"/workouts">) {
  const { view, d, m } = await searchParams;
  const today = await getToday();

  if (view === "calendar") {
    const month = isMonthKey(m) ? m : monthKey(isYmd(d) ? d : today);
    const { start, end } = monthRange(month);
    const workouts = await getWorkoutsBetween(start, end);
    return <WorkoutsView key={month} view="calendar" today={today} month={month} workouts={workouts} />;
  }

  const date = isYmd(d) ? d : today;
  const start = weekStart(date);
  const workouts = await getWorkoutsBetween(start, addDays(start, 6));
  return <WorkoutsView key={date} view="day" today={today} date={date} workouts={workouts} />;
}
