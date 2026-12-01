"use client";

import Link from "next/link";
import {
  EN_DAYS,
  EN_MONTHS,
  addDays,
  addMonths,
  daysInMonth,
  monthKey,
  monthLabel,
  parseYmd,
  relativeLabel,
  toYmd,
  weekStart,
  weekday,
} from "@/lib/dates";
import { UNTYPED_COLOR, WORKOUT_TYPES, type WorkoutDTO, formatSet, formatVolume, workoutTotals, workoutType } from "@/lib/workouts";
import { IconChevron, IconLog } from "./icons";

/** Highlighter colour for a session: its push / pull / legs colour, or a neutral one if untyped. */
const colorOf = (w: WorkoutDTO) => workoutType(w.type)?.color ?? UNTYPED_COLOR;
const titleOf = (w: WorkoutDTO) => workoutType(w.type)?.label ?? "Workout";
const WEEK_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

export function WorkoutsView(
  props:
    | { view: "day"; today: string; date: string; workouts: WorkoutDTO[] /* this week */ }
    | { view: "calendar"; today: string; month: string; workouts: WorkoutDTO[] /* this month */ },
) {
  const date = props.view === "day" ? props.date : null;
  const month = props.view === "calendar" ? props.month : monthKey(props.date);

  return (
    <div className="max-w-5xl">
      {/* View switch + log button */}
      <div className="flex items-center justify-between gap-3">
        <nav className="grid w-full max-w-56 grid-cols-2 rounded-xl bg-rule/70 p-0.5" aria-label="Workout views">
          {(
            [
              ["day", "Day", `/workouts?d=${date ?? props.today}`],
              ["calendar", "Calendar", `/workouts?view=calendar&m=${month}`],
            ] as const
          ).map(([v, label, href]) => (
            <Link
              key={v}
              href={href}
              aria-current={props.view === v ? "page" : undefined}
              className={`rounded-[10px] py-1.5 text-center text-[15px] font-semibold ${props.view === v ? "bg-surface text-ink shadow-sm" : "text-pencil"}`}
            >
              {label}
            </Link>
          ))}
        </nav>
        <Link
          href={`/workouts/new?d=${date ?? props.today}`}
          className="flex shrink-0 items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-[15px] font-semibold whitespace-nowrap text-on-accent hover:opacity-90"
        >
          <IconLog className="h-4 w-4" />
          Log workout
        </Link>
      </div>

      {props.view === "day" ? <DayView {...props} /> : <CalendarView {...props} />}
    </div>
  );
}

function DayView({ today, date, workouts }: { today: string; date: string; workouts: WorkoutDTO[] }) {
  const { d, m, y } = parseYmd(date);
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart(date), i));
  const onDay = workouts.filter((w) => w.date === date);
  const rel = relativeLabel(date, today);

  return (
    <div className="mt-6">
      {/* Date + week strip */}
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[15px] text-pencil">{["Today", "Yesterday", "Tomorrow"].includes(rel) ? rel : EN_DAYS[weekday(date)]}</p>
          <h2 className="text-[26px] leading-tight font-bold tracking-tight">
            {d} {EN_MONTHS[m - 1]} <span className="font-normal text-pencil">{y}</span>
          </h2>
        </div>
        {date !== today && (
          <Link href={`/workouts?d=${today}`} className="mb-1 rounded-full border border-rule bg-surface px-3.5 py-1.5 text-[15px] font-semibold">
            Today
          </Link>
        )}
      </div>

      <div className="mt-4 flex items-center gap-1 rounded-2xl border border-rule bg-surface p-1.5">
        <Link href={`/workouts?d=${addDays(date, -7)}`} aria-label="Previous week" className="grid h-12 w-8 shrink-0 place-items-center text-pencil hover:text-ink">
          <IconChevron className="h-5 w-5 rotate-180" />
        </Link>
        <div className="grid flex-1 grid-cols-7">
          {week.map((day, i) => {
            const selected = day === date;
            const first = workouts.find((w) => w.date === day);
            return (
              <Link
                key={day}
                href={`/workouts?d=${day}`}
                aria-current={selected ? "date" : undefined}
                aria-label={`${EN_DAYS[weekday(day)]} ${parseYmd(day).d}${first ? `, ${titleOf(first)} workout` : ""}`}
                className={`flex flex-col items-center gap-1 rounded-xl py-1.5 ${selected ? "bg-accent text-on-accent" : "hover:bg-paper"}`}
              >
                <span className={`text-[12px] ${selected ? "text-on-accent/70" : "text-pencil"}`}>{WEEK_LETTERS[i]}</span>
                <span className={`text-[17px] font-semibold tabular-nums ${!selected && day > today ? "text-pencil/60" : ""}`}>{parseYmd(day).d}</span>
                <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ background: first ? colorOf(first) : "transparent" }} />
              </Link>
            );
          })}
        </div>
        <Link href={`/workouts?d=${addDays(date, 7)}`} aria-label="Next week" className="grid h-12 w-8 shrink-0 place-items-center text-pencil hover:text-ink">
          <IconChevron className="h-5 w-5" />
        </Link>
      </div>

      {/* Workouts that day */}
      <div className="mt-6 space-y-4">
        {onDay.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-pencil/40 px-5 py-10 text-center">
            <p className="text-[17px] font-semibold">No workout on this day</p>
            <p className="mt-1 text-[15px] text-pencil">Log one to track your sets, weights and reps.</p>
            <Link
              href={`/workouts/new?d=${date}`}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-accent px-5 py-3 text-[15px] font-semibold text-on-accent hover:opacity-90"
            >
              <IconLog className="h-4 w-4" />
              Log workout
            </Link>
          </div>
        ) : (
          onDay.map((w) => <WorkoutCard key={w.id} workout={w} />)
        )}
      </div>
    </div>
  );
}

function WorkoutCard({ workout: w }: { workout: WorkoutDTO }) {
  const t = workoutTotals(w);
  return (
    <Link href={`/workouts/${w.id}`} className="block rounded-2xl border border-rule bg-surface p-5 transition-colors hover:border-pencil/40">
      <div className="flex items-start justify-between gap-3">
        <h3 className="flex items-center gap-2.5 text-[20px] leading-tight font-bold tracking-tight">
          <span aria-hidden className="h-3.5 w-3.5 rounded-full" style={{ background: colorOf(w) }} />
          {titleOf(w)}
        </h3>
        <span className="flex shrink-0 items-center gap-0.5 text-[15px] font-semibold text-pencil">
          Edit <IconChevron className="h-4 w-4" />
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2">
        <Stat label="Exercises" value={String(t.exercises)} />
        <Stat label="Sets" value={String(t.sets)} />
        <Stat label="Volume" value={t.volume ? formatVolume(t.volume) : "–"} />
      </dl>
      <ul className="mt-4 divide-y divide-rule">
        {w.exercises.map((e, i) => (
          <li key={i} className="py-3 first:pt-0 last:pb-0">
            <p className="text-[17px] font-semibold">{e.name}</p>
            {e.sets.length > 0 ? (
              <ol className="mt-2 flex flex-wrap gap-1.5">
                {e.sets.map((s, j) => (
                  <li key={j} className="rounded-lg bg-paper px-2.5 py-1 text-[15px] tabular-nums">
                    <span className="mr-1.5 text-[13px] text-pencil">{j + 1}</span>
                    {formatSet(s)}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-1 text-[15px] text-pencil">No sets recorded</p>
            )}
          </li>
        ))}
      </ul>
      {w.note && <p className="mt-4 border-t border-rule pt-3 text-[15px] text-pencil">{w.note}</p>}
    </Link>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-paper px-3 py-2">
      <dt className="text-[13px] text-pencil">{label}</dt>
      <dd className="truncate text-[17px] font-bold tabular-nums">{value}</dd>
    </div>
  );
}

function CalendarView({ today, month, workouts }: { today: string; month: string; workouts: WorkoutDTO[] }) {
  const { month: mName, year } = monthLabel(month);
  const [y, m] = month.split("-").map(Number);
  const days = Array.from({ length: daysInMonth(y, m) }, (_, i) => toYmd(y, m, i + 1));
  const lead = (weekday(days[0]) + 6) % 7;
  const trail = (7 - ((lead + days.length) % 7)) % 7;
  const byDate = new Map<string, WorkoutDTO[]>();
  for (const w of workouts) byDate.set(w.date, [...(byDate.get(w.date) ?? []), w]);

  const totals = workouts.reduce(
    (a, w) => {
      const t = workoutTotals(w);
      return { sets: a.sets + t.sets, volume: a.volume + t.volume };
    },
    { sets: 0, volume: 0 },
  );

  return (
    <div className="mt-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[22px] font-bold tracking-tight">
          {mName} <span className="font-normal text-pencil">{year}</span>
        </h2>
        <div className="flex items-center gap-1">
          {monthKey(today) !== month && (
            <Link href={`/workouts?view=calendar&m=${monthKey(today)}`} className="mr-1 rounded-full border border-rule bg-surface px-3.5 py-1.5 text-[15px] font-semibold">
              This month
            </Link>
          )}
          <Link href={`/workouts?view=calendar&m=${addMonths(month, -1)}`} aria-label="Previous month" className="grid h-10 w-10 place-items-center rounded-full bg-surface hover:bg-rule/40">
            <IconChevron className="h-5 w-5 rotate-180" />
          </Link>
          <Link href={`/workouts?view=calendar&m=${addMonths(month, 1)}`} aria-label="Next month" className="grid h-10 w-10 place-items-center rounded-full bg-surface hover:bg-rule/40">
            <IconChevron className="h-5 w-5" />
          </Link>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-3">
        <BigStat label="Workouts" value={String(workouts.length)} />
        <BigStat label="Sets" value={String(totals.sets)} />
        <BigStat label="Volume" value={totals.volume ? formatVolume(totals.volume) : "–"} />
      </dl>

      <section className="mt-4 rounded-2xl border border-rule bg-surface px-2 pt-2 pb-3 md:px-3">
        <div className="grid grid-cols-7 text-center text-[13px] text-pencil">
          {WEEK_LETTERS.map((d, i) => (
            <span key={i} className="py-2">
              {d}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-y-1 md:gap-y-0 md:overflow-hidden md:rounded-xl md:border-t md:border-l md:border-rule">
          {Array.from({ length: lead }, (_, i) => (
            <span key={`b${i}`} aria-hidden className="md:border-r md:border-b md:border-rule md:bg-paper/50" />
          ))}
          {days.map((day) => {
            const list = byDate.get(day) ?? [];
            const has = list.length > 0;
            return (
              <Link
                key={day}
                href={`/workouts?d=${day}`}
                aria-label={`${EN_DAYS[weekday(day)]} ${parseYmd(day).d}${has ? `, ${list.length} workout${list.length > 1 ? "s" : ""}` : ""}`}
                className="flex h-14 flex-col items-center pt-1.5 md:h-24 md:items-stretch md:border-r md:border-b md:border-rule md:px-2 md:pt-2 md:hover:bg-paper/60"
              >
                <span
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[17px] tabular-nums md:self-start ${
                    has ? "font-semibold text-mark-ink" : day === today ? "font-bold ring-[1.5px] ring-accent" : day > today ? "text-pencil/60" : ""
                  }`}
                  style={has ? { background: colorOf(list[0]) } : undefined}
                >
                  {parseYmd(day).d}
                </span>
                <span className="mt-1 hidden min-w-0 flex-col gap-0.5 md:flex">
                  {list.slice(0, 2).map((w) => (
                    <span key={w.id} className="truncate text-left text-[12px] font-semibold">
                      {w.type ? titleOf(w) : `${w.exercises.length} exercise${w.exercises.length === 1 ? "" : "s"}`}
                    </span>
                  ))}
                </span>
              </Link>
            );
          })}
          {Array.from({ length: trail }, (_, i) => (
            <span key={`a${i}`} aria-hidden className="hidden md:block md:border-r md:border-b md:border-rule md:bg-paper/50" />
          ))}
        </div>
      </section>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[15px] text-pencil">
        {WORKOUT_TYPES.map((t) => (
          <span key={t.id} className="flex items-center gap-1.5">
            <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: t.color }} />
            {t.label}
          </span>
        ))}
        <span className="ml-auto">Tap a day to open it</span>
      </div>
    </div>
  );
}

function BigStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-2xl border border-rule bg-surface p-4">
      <dt className="truncate text-[13px] text-pencil">{label}</dt>
      <dd className="mt-1 truncate text-[22px] font-bold tabular-nums">{value}</dd>
    </div>
  );
}
