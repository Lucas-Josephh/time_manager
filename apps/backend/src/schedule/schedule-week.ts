import { DayOfWeek, type TimeSlotType } from '../generated/prisma/enums';

/** Prisma defines the weekday names and their Monday-to-Sunday order. */
export const SCHEDULE_DAYS: readonly DayOfWeek[] = Object.values(DayOfWeek);

/** A period of a day: work, lunch or another break, without crossing midnight. */
export type ScheduleSlot = {
  type: TimeSlotType;
  startTime: string;
  endTime: string;
};

/** A week keyed by the shared DayOfWeek enum; an empty array is a day off. */
export type ScheduleWeek = Record<DayOfWeek, ScheduleSlot[]>;

/** Build a week from a value per day, always in Monday-to-Sunday order. */
export function createWeek<T>(
  value: (day: DayOfWeek) => T,
): Record<DayOfWeek, T> {
  return Object.fromEntries(
    SCHEDULE_DAYS.map((day): [DayOfWeek, T] => [day, value(day)]),
  ) as Record<DayOfWeek, T>;
}

/** Periods of each day, in order; a day without any is off. */
export function weekFromStoredDays(
  days: { dayOfWeek: DayOfWeek; timeSlots: ScheduleSlot[] }[],
): ScheduleWeek {
  const week = createWeek<ScheduleSlot[]>(() => []);
  for (const { dayOfWeek, timeSlots } of days) {
    if (!(dayOfWeek in week)) continue;
    week[dayOfWeek] = timeSlots
      .map(({ type, startTime, endTime }) => ({
        type,
        // "9:00" is accepted as well as "09:00": always expose the latter.
        startTime: startTime.padStart(5, '0'),
        endTime: endTime.padStart(5, '0'),
      }))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }
  return week;
}
