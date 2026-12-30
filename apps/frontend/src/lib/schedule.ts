import {
  DAYS_OF_WEEK,
  type ScheduleAssignment,
  type ScheduleDay,
  type WeeklySchedule,
} from '@/lib/api';
import { addDays } from '@/lib/timesheet';

/** Monday to Sunday; undefined is a day off. */
export type Week = (ScheduleDay | undefined)[];

export const toWeek = (schedule: WeeklySchedule): Week =>
  DAYS_OF_WEEK.map((day) => schedule[day][0]);

/** The assignment in effect on `day`; they come latest start first. */
export const assignmentOn = (assignments: ScheduleAssignment[], day: Date) =>
  assignments.find(
    ({ effectiveFrom }) => new Date(effectiveFrom) < addDays(day, 1),
  );

/** The week of `monday`, day by day: the schedule may change midweek. */
export const assignedWeek = (
  assignments: ScheduleAssignment[],
  monday: Date,
): Week =>
  DAYS_OF_WEEK.map((day, index) => {
    const assignment = assignmentOn(assignments, addDays(monday, index));
    return assignment?.workSchedule.weeklySchedule[day][0];
  });

/** Periods of work of a day: before and after the break, or a single one. */
export function toPeriods(day?: ScheduleDay): [string, string][] {
  if (!day) return [];
  const { startTime, lunchTime, backToWorkTime, endTime } = day;
  return lunchTime === null || backToWorkTime === null
    ? [[startTime, endTime]]
    : [
        [startTime, lunchTime],
        [backToWorkTime, endTime],
      ];
}

export function toMinutes(time: string) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/** Without the breaks. A day whose times are being typed counts for nothing. */
export const plannedMinutes = (week: Week): number =>
  week.reduce((total, day) => {
    const minutes = toPeriods(day).reduce(
      (sum, [start, end]) => sum + toMinutes(end) - toMinutes(start),
      0,
    );
    return total + (Math.max(0, minutes) || 0);
  }, 0);
