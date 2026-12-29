import { describe, expect, it } from 'vitest';
import type { ScheduleAssignment, ScheduleDay } from '@/lib/api';
import { assignedWeek, plannedMinutes, toPeriods } from './schedule';

const office: ScheduleDay = {
  startTime: '09:00',
  lunchTime: '12:00',
  backToWorkTime: '13:00',
  endTime: '17:30',
};
const morning: ScheduleDay = {
  startTime: '08:00',
  lunchTime: null,
  backToWorkTime: null,
  endTime: '12:00',
};

const assignment = (effectiveFrom: string, day: ScheduleDay) =>
  ({
    effectiveFrom,
    workSchedule: {
      weeklySchedule: {
        MONDAY: [day],
        TUESDAY: [day],
        WEDNESDAY: [day],
        THURSDAY: [day],
        FRIDAY: [day],
        SATURDAY: [],
        SUNDAY: [],
      },
    },
  }) as unknown as ScheduleAssignment;

describe('toPeriods', () => {
  it('splits a day around its break', () => {
    expect(toPeriods(office)).toEqual([
      ['09:00', '12:00'],
      ['13:00', '17:30'],
    ]);
    expect(toPeriods(morning)).toEqual([['08:00', '12:00']]);
    expect(toPeriods(undefined)).toEqual([]);
  });
});

describe('plannedMinutes', () => {
  it('leaves out breaks and days off', () => {
    expect(plannedMinutes([office, morning, undefined])).toBe(450 + 240);
  });

  it('ignores a day whose times are being typed', () => {
    expect(plannedMinutes([{ ...office, endTime: '' }, morning])).toBe(240);
  });
});

describe('assignedWeek', () => {
  const monday = new Date(2026, 11, 28);

  it('follows a schedule that changes midweek', () => {
    const week = assignedWeek(
      [
        assignment(new Date(2026, 11, 30).toISOString(), morning),
        assignment(new Date(2026, 10, 2).toISOString(), office),
      ],
      monday,
    );
    expect(week).toEqual([
      office,
      office,
      morning,
      morning,
      morning,
      undefined,
      undefined,
    ]);
  });

  it('is empty before the first assignment', () => {
    const later = assignment(new Date(2027, 0, 4).toISOString(), office);
    expect(assignedWeek([later], monday)).toEqual(Array(7).fill(undefined));
  });
});
