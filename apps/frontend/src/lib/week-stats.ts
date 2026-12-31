import type { ClockDay } from '@/lib/api';

const DAYS_IN_WEEK = 7;

export type WeekStats = {
  workedMinutes: number;
  plannedMinutes: number;
  remainingMinutes: number;
  overtimeMinutes: number;
  /**
   * Changes from last week up to the same weekday (0.05 for +5%), null when
   * there was nothing to compare with.
   */
  workedChange: number | null;
  overtimeChange: number | null;
};

/** The current week, from last week then this week. */
export const currentWeek = (days: ClockDay[]) => days.slice(DAYS_IN_WEEK);

const sum = (days: ClockDay[], field: 'workedMinutes' | 'plannedMinutes') =>
  days.reduce((total, day) => total + day[field], 0);

/** Time worked beyond the schedule, day by day: a short day does not reduce it. */
const overtime = (days: ClockDay[]) =>
  days.reduce(
    (total, { workedMinutes, plannedMinutes }) =>
      total + Math.max(0, workedMinutes - plannedMinutes),
    0,
  );

const change = (current: number, before: number) =>
  before > 0 ? (current - before) / before : null;

/**
 * Figures of the current week.
 * @param days last week then this week, Monday to Sunday.
 * @param today date (YYYY-MM-DD) in the second week.
 */
export function summarizeWeek(days: ClockDay[], today: string): WeekStats {
  const lastWeek = days.slice(0, DAYS_IN_WEEK);
  const thisWeek = currentWeek(days);
  const elapsedDays = thisWeek.filter(({ date }) => date <= today).length;
  const before = lastWeek.slice(0, elapsedDays);

  const workedMinutes = sum(thisWeek, 'workedMinutes');
  const plannedMinutes = sum(thisWeek, 'plannedMinutes');
  // Without any planned hours there is nothing to exceed.
  const overtimeMinutes = plannedMinutes > 0 ? overtime(thisWeek) : 0;
  const overtimeBefore =
    sum(lastWeek, 'plannedMinutes') > 0 ? overtime(before) : 0;

  return {
    workedMinutes,
    plannedMinutes,
    remainingMinutes: Math.max(0, plannedMinutes - workedMinutes),
    overtimeMinutes,
    workedChange: change(workedMinutes, sum(before, 'workedMinutes')),
    overtimeChange: change(overtimeMinutes, overtimeBefore),
  };
}
