import type { DayOfWeek } from '../generated/prisma/enums';
import {
  SCHEDULE_DAYS,
  slotsToDay,
  type ScheduleSlot,
} from '../schedule/schedule-week';
import { addDays, toInstant } from './local-time';

const DEFAULT_TIMEZONE = 'Europe/Paris';

type Session = { startedAt: Date; endedAt: Date | null };
type Period = { start: Date; end: Date };
type Assignment = {
  effectiveFrom: Date;
  workSchedule: {
    timezone: string;
    days: { dayOfWeek: DayOfWeek; timeSlots: ScheduleSlot[] }[];
  };
};

export type ClockDayStatus = 'completed' | 'missing';

export type ClockDay = {
  date: string;
  clockIn: Date | null;
  lunchStart: Date | null;
  lunchEnd: Date | null;
  clockOut: Date | null;
  workedMinutes: number;
  status: ClockDayStatus | null;
};

/** The gap between two sessions that covers most of the planned break. */
function findLunch(sessions: Session[], planned: Period): Period | null {
  let lunch: Period | null = null;
  let longestOverlap = 0;

  for (const [index, { startedAt: end }] of sessions.entries()) {
    const start = sessions[index - 1]?.endedAt;
    if (!start) continue;
    const overlap =
      Math.min(end.getTime(), planned.end.getTime()) -
      Math.max(start.getTime(), planned.start.getTime());
    if (overlap > longestOverlap) {
      longestOverlap = overlap;
      lunch = { start, end };
    }
  }
  return lunch;
}

/**
 * Summary of one calendar day. Sessions and assignments are given oldest first.
 * The schedule is the one in force at the end of the day, and a session belongs
 * to the day it started on in the time zone of that schedule.
 */
export function summarizeDay(
  date: string,
  sessions: Session[],
  assignments: Assignment[],
  now: Date,
): ClockDay {
  const endOfDay = (timezone: string) =>
    toInstant(addDays(date, 1), '00:00', timezone);
  const schedule = assignments.findLast(
    ({ effectiveFrom, workSchedule }) =>
      effectiveFrom < endOfDay(workSchedule.timezone),
  )?.workSchedule;
  const timezone = schedule?.timezone ?? DEFAULT_TIMEZONE;
  const start = toInstant(date, '00:00', timezone);
  const end = endOfDay(timezone);

  const weekday =
    SCHEDULE_DAYS[(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7];
  const planned = slotsToDay(
    schedule?.days.find(({ dayOfWeek }) => dayOfWeek === weekday)?.timeSlots ??
      [],
  );

  const ofDay = sessions.filter(
    ({ startedAt }) => startedAt >= start && startedAt < end,
  );
  const lunch =
    planned?.lunchTime && planned.backToWorkTime
      ? findLunch(ofDay, {
          start: toInstant(date, planned.lunchTime, timezone),
          end: toInstant(date, planned.backToWorkTime, timezone),
        })
      : null;
  const clockOut = ofDay.at(-1)?.endedAt ?? null;
  const workedMs = ofDay.reduce(
    (total, { startedAt, endedAt }) =>
      endedAt ? total + endedAt.getTime() - startedAt.getTime() : total,
    0,
  );

  // Nothing is expected before the day ends, nor on a day off left unworked.
  const isExpected = end <= now && (planned !== null || ofDay.length > 0);

  return {
    date,
    clockIn: ofDay[0]?.startedAt ?? null,
    lunchStart: lunch?.start ?? null,
    lunchEnd: lunch?.end ?? null,
    clockOut,
    workedMinutes: Math.floor(workedMs / 60_000),
    status: isExpected ? (clockOut ? 'completed' : 'missing') : null,
  };
}
