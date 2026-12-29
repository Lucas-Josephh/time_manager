import { describe, expect, it } from 'vitest';
import type { ClockDay } from '@/lib/api';
import { summarizeWeek } from './week-stats';

const HOUR = 60;

/** Two weeks from Monday 21 December 2026, given as hours per day. */
const twoWeeks = (worked: number[], plannedPerDay = 7): ClockDay[] =>
  Array.from({ length: 14 }, (_, index) => ({
    date: new Date(Date.UTC(2026, 11, 21 + index)).toISOString().slice(0, 10),
    clockIn: null,
    lunchStart: null,
    lunchEnd: null,
    clockOut: null,
    workedMinutes: (worked[index] ?? 0) * HOUR,
    plannedMinutes: index % 7 < 5 ? plannedPerDay * HOUR : 0,
    status: null,
  }));

const tuesday = '2026-12-29';

describe('summarizeWeek', () => {
  it('compares with last week up to the same weekday', () => {
    // Overtime by Tuesday: 2 hours last week, 3 hours this week.
    const days = twoWeeks([8, 8, 10, 10, 10, 0, 0, 10, 2]);

    expect(summarizeWeek(days, tuesday)).toEqual({
      workedMinutes: 12 * HOUR,
      plannedMinutes: 35 * HOUR,
      remainingMinutes: 23 * HOUR,
      overtimeMinutes: 3 * HOUR,
      workedChange: -0.25,
      overtimeChange: 0.5,
    });
  });

  it('counts overtime day by day, days off included', () => {
    const days = twoWeeks([0, 0, 0, 0, 0, 0, 0, 9, 5, 7, 7, 7, 1]);

    expect(summarizeWeek(days, '2027-01-02')).toMatchObject({
      overtimeMinutes: 3 * HOUR,
      remainingMinutes: 0,
    });
  });

  it('has no change nor overtime without anything to compare with', () => {
    const days = twoWeeks([0, 0, 0, 0, 0, 0, 0, 8], 0);

    expect(summarizeWeek(days, tuesday)).toMatchObject({
      overtimeMinutes: 0,
      remainingMinutes: 0,
      workedChange: null,
      overtimeChange: null,
    });
  });
});
