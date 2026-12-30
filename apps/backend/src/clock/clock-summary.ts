import type { DayOfWeek } from '../generated/prisma/enums';
import {
  SCHEDULE_DAYS,
  slotsToDay,
  type ScheduleSlot,
} from '../schedule/schedule-week';
import { addDays, toInstant, toLocalDate } from './local-time';

const DEFAULT_TIMEZONE = 'Europe/Paris';

/** A day of work: the lunch break is null until it is clocked. */
type Session = {
  startedAt: Date;
  lunchAt: Date | null;
  backToWorkAt: Date | null;
  endedAt: Date | null;
  /** Set when the clock-out was forgotten: the session is not counted. */
  cancelledAt?: Date | null;
};
type PlannedSchedule = {
  timezone: string;
  days: { dayOfWeek: DayOfWeek; timeSlots: ScheduleSlot[] }[];
};
type Assignment = { effectiveFrom: Date; workSchedule: PlannedSchedule };

export type ClockDayStatus = 'completed' | 'missing' | 'review';

export type ClockDay = {
  date: string;
  clockIn: Date | null;
  lunchStart: Date | null;
  lunchEnd: Date | null;
  clockOut: Date | null;
  workedMinutes: number;
  plannedMinutes: number;
  status: ClockDayStatus | null;
};

/** Minutes since midnight of a schedule time (H:mm or HH:mm). */
function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/** The planned time slots of a calendar date (YYYY-MM-DD), none on a day off. */
function plannedSlots(
  date: string,
  schedule: PlannedSchedule | undefined,
): ScheduleSlot[] {
  const weekday =
    SCHEDULE_DAYS[(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7];
  return (
    schedule?.days.find(({ dayOfWeek }) => dayOfWeek === weekday)?.timeSlots ??
    []
  );
}

/** Whether an instant falls in the lunch break planned by a schedule. */
export function isLunchBreak(now: Date, schedule: PlannedSchedule): boolean {
  const date = toLocalDate(now, schedule.timezone);
  const planned = slotsToDay(plannedSlots(date, schedule));
  if (!planned?.lunchTime || !planned.backToWorkTime) return false;

  return (
    now >= toInstant(date, planned.lunchTime, schedule.timezone) &&
    now < toInstant(date, planned.backToWorkTime, schedule.timezone)
  );
}

/**
 * Time worked in a session. The parts that are not over yet are not counted,
 * nor is a session cancelled because its clock-out was forgotten.
 */
function workedIn({
  startedAt,
  lunchAt,
  backToWorkAt,
  endedAt,
  cancelledAt,
}: Session) {
  if (cancelledAt) return 0;
  if (!lunchAt) return endedAt ? endedAt.getTime() - startedAt.getTime() : 0;

  const morning = lunchAt.getTime() - startedAt.getTime();
  const afternoon =
    backToWorkAt && endedAt ? endedAt.getTime() - backToWorkAt.getTime() : 0;
  return morning + afternoon;
}

/**
 * Summary of one calendar day. Sessions and assignments are given oldest first.
 * The schedule is the one in force at the end of the day, and a session belongs
 * to the day it started on in the time zone of that schedule. A day worked for
 * more than `maxDailyMs` has to be reviewed.
 */
export function summarizeDay(
  date: string,
  sessions: Session[],
  assignments: Assignment[],
  now: Date,
  maxDailyMs: number,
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

  const slots = plannedSlots(date, schedule);
  const planned = slotsToDay(slots);

  const ofDay = sessions.filter(
    ({ startedAt }) => startedAt >= start && startedAt < end,
  );
  const withLunch = ofDay.find(
    ({ lunchAt, cancelledAt }) => lunchAt && !cancelledAt,
  );
  const clockOut = ofDay.at(-1)?.endedAt ?? null;
  const workedMs = ofDay.reduce(
    (total, session) => total + workedIn(session),
    0,
  );

  // Nothing is expected before the day ends, nor on a day off left unworked.
  const isExpected = end <= now && (planned !== null || ofDay.length > 0);
  // A session left without an end is still open, or its clock-out was forgotten.
  const isComplete =
    ofDay.length > 0 && ofDay.every(({ endedAt }) => endedAt !== null);

  let status: ClockDayStatus | null = null;
  if (isExpected && !isComplete) status = 'missing';
  else if (workedMs > maxDailyMs) status = 'review';
  else if (isExpected) status = 'completed';

  return {
    date,
    clockIn: ofDay[0]?.startedAt ?? null,
    lunchStart: withLunch?.lunchAt ?? null,
    lunchEnd: withLunch?.backToWorkAt ?? null,
    clockOut,
    workedMinutes: Math.floor(workedMs / 60_000),
    plannedMinutes: slots.reduce(
      (total, { startTime, endTime }) =>
        total + toMinutes(endTime) - toMinutes(startTime),
      0,
    ),
    status,
  };
}
