import { TimeSlotType, type DayOfWeek } from '../generated/prisma/enums';
import { SCHEDULE_DAYS, type ScheduleSlot } from '../schedule/schedule-week';
import { addDays, toInstant } from './local-time';

const DEFAULT_TIMEZONE = 'Europe/Paris';
const MINUTE_IN_MS = 60_000;

type Session = { startedAt: Date; endedAt: Date | null };
type Period = { start: Date; end: Date };
type Schedule = {
  timezone: string;
  days: { dayOfWeek: DayOfWeek; timeSlots: ScheduleSlot[] }[];
};
type Assignment = { effectiveFrom: Date; workSchedule: Schedule };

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

/**
 * Summary of one calendar day. Sessions and assignments are given oldest first.
 * A session belongs to the day it started on, in the time zone of the schedule.
 * A day worked for more than `maxDailyMs` has to be reviewed.
 */
export function summarizeDay(
  date: string,
  sessions: Session[],
  assignments: Assignment[],
  now: Date,
  maxDailyMs: number,
): ClockDay {
  const schedule = findSchedule(date, assignments);
  const timezone = schedule?.timezone ?? DEFAULT_TIMEZONE;
  const slots = findSlots(date, schedule);
  const day = dayPeriod(date, timezone);

  const daySessions = sessions.filter(
    ({ startedAt }) => startedAt >= day.start && startedAt < day.end,
  );
  const lunch = findLunch(daySessions, plannedLunch(date, slots, timezone));
  const workedMs = sumWorkedMs(daySessions);

  return {
    date,
    clockIn: daySessions.at(0)?.startedAt ?? null,
    lunchStart: lunch?.start ?? null,
    lunchEnd: lunch?.end ?? null,
    clockOut: daySessions.at(-1)?.endedAt ?? null,
    workedMinutes: Math.floor(workedMs / MINUTE_IN_MS),
    plannedMinutes: sumPlannedMinutes(slots),
    status: findStatus(daySessions, {
      isOver: day.end <= now,
      isWorkday: slots.length > 0,
      isTooLong: workedMs > maxDailyMs,
    }),
  };
}

/** From midnight to midnight, in the given time zone. */
function dayPeriod(date: string, timezone: string): Period {
  return {
    start: toInstant(date, '00:00', timezone),
    end: toInstant(addDays(date, 1), '00:00', timezone),
  };
}

/** The schedule in force at the end of the day. */
function findSchedule(
  date: string,
  assignments: Assignment[],
): Schedule | undefined {
  return assignments.findLast(
    ({ effectiveFrom, workSchedule }) =>
      effectiveFrom < dayPeriod(date, workSchedule.timezone).end,
  )?.workSchedule;
}

/** The planned periods of the day, none on a day off. */
function findSlots(date: string, schedule?: Schedule): ScheduleSlot[] {
  // getUTCDay() starts on Sunday, SCHEDULE_DAYS on Monday.
  const weekday = SCHEDULE_DAYS[(new Date(date).getUTCDay() + 6) % 7];
  const day = schedule?.days.find(({ dayOfWeek }) => dayOfWeek === weekday);
  return day?.timeSlots ?? [];
}

function plannedLunch(
  date: string,
  slots: ScheduleSlot[],
  timezone: string,
): Period | null {
  const lunch = slots.find(({ type }) => type === TimeSlotType.LUNCH);
  if (!lunch) return null;
  return {
    start: toInstant(date, lunch.startTime, timezone),
    end: toInstant(date, lunch.endTime, timezone),
  };
}

/** The clocked gap that covers most of the planned lunch, if any does. */
function findLunch(sessions: Session[], planned: Period | null): Period | null {
  if (!planned) return null;

  let lunch: Period | null = null;
  let longestOverlap = 0;
  for (const gap of findGaps(sessions)) {
    const overlap = overlapMs(gap, planned);
    if (overlap > longestOverlap) {
      longestOverlap = overlap;
      lunch = gap;
    }
  }
  return lunch;
}

/** The time between each clock-out and the next clock-in. */
function findGaps(sessions: Session[]): Period[] {
  return sessions.slice(1).flatMap(({ startedAt }, index) => {
    const previousEnd = sessions[index].endedAt;
    return previousEnd ? [{ start: previousEnd, end: startedAt }] : [];
  });
}

/** Time shared by two periods, negative when they are apart. */
function overlapMs(a: Period, b: Period): number {
  const start = Math.max(a.start.getTime(), b.start.getTime());
  const end = Math.min(a.end.getTime(), b.end.getTime());
  return end - start;
}

/** Open sessions are not counted. */
function sumWorkedMs(sessions: Session[]): number {
  return sessions.reduce(
    (total, { startedAt, endedAt }) =>
      endedAt ? total + endedAt.getTime() - startedAt.getTime() : total,
    0,
  );
}

function sumPlannedMinutes(slots: ScheduleSlot[]): number {
  return slots
    .filter(({ type }) => type === TimeSlotType.WORK)
    .reduce(
      (total, { startTime, endTime }) =>
        total + toMinutes(endTime) - toMinutes(startTime),
      0,
    );
}

/** Minutes since midnight of a schedule time (H:mm or HH:mm). */
function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function findStatus(
  sessions: Session[],
  day: { isOver: boolean; isWorkday: boolean; isTooLong: boolean },
): ClockDayStatus | null {
  const hasSessions = sessions.length > 0;
  // Without an end, a session is still open or its clock-out was forgotten.
  const isComplete =
    hasSessions && sessions.every(({ endedAt }) => endedAt !== null);
  // Nothing is expected before the day ends, nor on a day off left unworked.
  const isExpected = day.isOver && (day.isWorkday || hasSessions);

  if (isExpected && !isComplete) return 'missing';
  if (day.isTooLong) return 'review';
  return isExpected ? 'completed' : null;
}
