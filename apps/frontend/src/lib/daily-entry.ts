import {
  DAYS_OF_WEEK,
  DailyEntriesApi,
  ScheduleApi,
  type DailyEntry,
  type ScheduleDay,
} from '@/lib/api';

type Slot = 'start_first' | 'lunch_first' | 'back_first' | 'end_first';
type Clocking = 'in' | 'out';
type Times = Partial<Pick<DailyEntry, Slot>>;

/** The given day with a "HH:mm" time. */
const timeOn = (day: Date, time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    hours,
    minutes,
  );
};

/**
 * The time of the day a clocking is saved in, from its type and the moment
 * it is made in the scheduled day:
 * - clock in before the lunch start: the clock in, if still empty;
 * - clock out between the lunch start and the lunch end: the lunch start;
 * - clock in between the lunch end and the end of the day: the lunch end;
 * - clock out from the end of the day: the clock out (the last one wins).
 * Null when the clocking does not fill anything.
 */
export function slotFor(
  clocking: Clocking,
  at: Date,
  scheduled: Pick<ScheduleDay, 'lunchTime' | 'backToWorkTime' | 'endTime'>,
  entry?: Times,
): Slot | null {
  const { lunchTime, backToWorkTime, endTime } = scheduled;
  const hasBreak = Boolean(lunchTime && backToWorkTime);
  const end = timeOn(at, endTime);

  if (clocking === 'out') {
    if (at >= end) return 'end_first';
    if (!hasBreak || entry?.lunch_first) return null;
    const inLunch =
      at >= timeOn(at, lunchTime!) && at < timeOn(at, backToWorkTime!);
    return inLunch ? 'lunch_first' : null;
  }

  if (!hasBreak || at < timeOn(at, lunchTime!)) {
    return !entry?.start_first && at < end ? 'start_first' : null;
  }
  const inAfternoon = at >= timeOn(at, backToWorkTime!) && at < end;
  return inAfternoon && !entry?.back_first ? 'back_first' : null;
}

const isSameDay = (iso: string, day: Date) =>
  new Date(iso).toDateString() === day.toDateString();

/**
 * Save a clocking in today's daily entry, which the first saved time creates.
 * Nothing is saved on a day off.
 */
export async function recordDailyEntry(
  userId: string,
  clocking: Clocking,
  at: Date = new Date(),
): Promise<DailyEntry | null> {
  const { assignment } = await ScheduleApi.get(userId);
  const weekday = DAYS_OF_WEEK[(at.getDay() + 6) % 7];
  const scheduled = assignment?.workSchedule.weeklySchedule[weekday][0];
  if (!scheduled) return null;

  const { items } = await DailyEntriesApi.findAll();
  const today = items.find((entry) => isSameDay(entry.createdAt, at));

  const slot = slotFor(clocking, at, scheduled, today);
  if (!slot) return today ?? null;

  const time = { [slot]: at.toISOString() };
  return today
    ? DailyEntriesApi.update(today.id, time)
    : DailyEntriesApi.create(time);
}
