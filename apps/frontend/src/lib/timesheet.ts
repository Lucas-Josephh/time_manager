import type { ClockSession, DailyEntry } from '@/lib/api';

/** Only "completed" and "missing" can be derived from the clock times. */
export type TimesheetStatus = 'completed' | 'approved' | 'missing' | 'pending';

export type TimesheetRow = {
  weekday: string;
  date: string;
  clockIn: string | null;
  lunchStart: string | null;
  lunchEnd: string | null;
  clockOut: string | null;
  worked: string | null;
  status: TimesheetStatus | null;
  isToday: boolean;
};

const WORKING_DAYS = 5;

const formatTime = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

const startOfDay = (day: Date) => {
  const start = new Date(day);
  start.setHours(0, 0, 0, 0);
  return start;
};

/** "8h 00m", or null when nothing has been worked. */
function formatWorked(milliseconds: number) {
  const minutes = Math.floor(milliseconds / 60_000);
  if (minutes <= 0) return null;

  const rest = String(minutes % 60).padStart(2, '0');
  return `${Math.floor(minutes / 60)}h ${rest}m`;
}

/**
 * The time worked on a day is the total saved by the server in the last
 * session of the day: globalInDay is midnight plus the time worked so far.
 */
function workedOn(day: Date, sessions: ClockSession[]) {
  const last = sessions
    .filter(
      (session) =>
        new Date(session.startedAt).toDateString() === day.toDateString(),
    )
    .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt))
    .at(-1);

  return last
    ? formatWorked(Date.parse(last.globalInDay) - startOfDay(day).getTime())
    : null;
}

function statusOf(entry: DailyEntry | undefined, isPast: boolean) {
  const times = entry
    ? [
        entry.start_first,
        entry.lunch_first,
        entry.back_first,
        entry.end_first,
      ]
    : [];
  if (times.length > 0 && times.every(Boolean)) return 'completed';
  // A day still under way, or to come, is not missing anything yet.
  return isPast ? 'missing' : null;
}

const mondayOf = (today: Date) => {
  const monday = startOfDay(today);
  monday.setDate(monday.getDate() - ((today.getDay() + 6) % 7));
  return monday;
};

/** The week of `today`: Monday 00:00 included, next Monday 00:00 excluded. */
export function weekRange(today: Date = new Date()) {
  const from = mondayOf(today);
  const to = new Date(from);
  to.setDate(from.getDate() + 7);
  return { from, to };
}

/** The date `weeks` weeks from `base` (negative: in the past). */
export function shiftWeeks(weeks: number, base: Date = new Date()) {
  const shifted = new Date(base);
  shifted.setDate(base.getDate() + weeks * 7);
  return shifted;
}

/** "28 Dec – 3 Jan 2027": Monday to Sunday of the week of `weekOf`. */
export function formatWeek(weekOf: Date) {
  const { from } = weekRange(weekOf);
  const sunday = new Date(from);
  sunday.setDate(from.getDate() + 6);

  const short = { day: 'numeric', month: 'short' } as const;
  return `${from.toLocaleDateString('en-GB', short)} – ${sunday.toLocaleDateString('en-GB', { ...short, year: 'numeric' })}`;
}

/**
 * Monday to Friday of the week of `weekOf`: the clock times come from the daily
 * entries, the time worked from the sessions. `now` tells which days are past.
 */
export function buildWeek(
  entries: DailyEntry[],
  sessions: ClockSession[],
  weekOf: Date = new Date(),
  now: Date = weekOf,
): TimesheetRow[] {
  const monday = mondayOf(weekOf);
  const startOfToday = startOfDay(now);

  return Array.from({ length: WORKING_DAYS }, (_, index) => {
    const day = new Date(monday);
    day.setDate(monday.getDate() + index);

    const entry = entries.find(
      (candidate) =>
        new Date(candidate.createdAt).toDateString() === day.toDateString(),
    );
    const name = day.toLocaleDateString('fr-FR', { weekday: 'long' });

    return {
      // First three letters, capitalised: "lundi" gives "Lun".
      weekday: name.charAt(0).toUpperCase() + name.slice(1, 3),
      date: day.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
      clockIn: formatTime(entry?.start_first ?? null),
      lunchStart: formatTime(entry?.lunch_first ?? null),
      lunchEnd: formatTime(entry?.back_first ?? null),
      clockOut: formatTime(entry?.end_first ?? null),
      worked: workedOn(day, sessions),
      status: statusOf(entry, day < startOfToday),
      isToday: day.getTime() === startOfToday.getTime(),
    };
  });
}
