import { DayOfWeek } from '../generated/prisma/enums';

/** Prisma defines the weekday names and their Monday-to-Sunday order. */
export const SCHEDULE_DAYS: readonly DayOfWeek[] = Object.values(DayOfWeek);

/** A stored work period, always within one day. */
export type ScheduleSlot = { startTime: string; endTime: string };

/**
 * A working day as the API exposes it. `lunchTime` and `backToWorkTime` come
 * together: both set for a day with a break, both absent for a continuous day.
 */
export type ScheduleDay = {
  startTime: string;
  lunchTime?: string | null;
  backToWorkTime?: string | null;
  endTime: string;
};

/** A week keyed by the shared DayOfWeek enum; an empty array is a day off. */
export type ScheduleWeek = Record<DayOfWeek, ScheduleDay[]>;

/** Build a week from a value per day, always in Monday-to-Sunday order. */
export function createWeek<T>(
  value: (day: DayOfWeek) => T,
): Record<DayOfWeek, T> {
  return Object.fromEntries(
    SCHEDULE_DAYS.map((day): [DayOfWeek, T] => [day, value(day)]),
  ) as Record<DayOfWeek, T>;
}

/** Slots stored for a day: before and after the break, or a single one. */
export function dayToSlots(day: ScheduleDay): ScheduleSlot[] {
  if (day.lunchTime && day.backToWorkTime) {
    return [
      { startTime: day.startTime, endTime: day.lunchTime },
      { startTime: day.backToWorkTime, endTime: day.endTime },
    ];
  }
  return [{ startTime: day.startTime, endTime: day.endTime }];
}

/**
 * Rebuild a day from its stored slots. The break runs from the end of the
 * first slot to the start of the last one, so extra slots in between are not
 * representable.
 */
export function slotsToDay(slots: ScheduleSlot[]): ScheduleDay | null {
  // "9:00" is accepted as well as "09:00": always expose the latter.
  const sorted = slots
    .map(({ startTime, endTime }) => ({
      startTime: startTime.padStart(5, '0'),
      endTime: endTime.padStart(5, '0'),
    }))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const first = sorted[0];
  const last = sorted.at(-1);
  if (!first || !last) return null;
  if (sorted.length === 1) {
    return {
      startTime: first.startTime,
      lunchTime: null,
      backToWorkTime: null,
      endTime: first.endTime,
    };
  }
  return {
    startTime: first.startTime,
    lunchTime: first.endTime,
    backToWorkTime: last.startTime,
    endTime: last.endTime,
  };
}

/** Week of days built from the stored days; a day without slots is off. */
export function weekFromStoredDays(
  days: { dayOfWeek: DayOfWeek; timeSlots: ScheduleSlot[] }[],
): ScheduleWeek {
  const week = createWeek<ScheduleDay[]>(() => []);
  for (const { dayOfWeek, timeSlots } of days) {
    if (dayOfWeek in week) {
      const day = slotsToDay(timeSlots);
      week[dayOfWeek] = day ? [day] : [];
    }
  }
  return week;
}
