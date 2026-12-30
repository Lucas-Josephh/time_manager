import { describe, expect, it } from 'vitest';
import {
  formatDay,
  formatFullDate,
  formatWeek,
  lastTwoWeeks,
  shiftWeeks,
  splitMinutes,
  toIsoDate,
  workingWeek,
} from './timesheet';

// Thursday 31 December 2026.
const today = new Date(2026, 11, 31, 10, 0);

describe('week navigation', () => {
  it('requests Monday to Friday of the week', () => {
    expect(workingWeek(today)).toEqual({
      from: '2026-12-28',
      to: '2027-01-01',
    });
    expect(workingWeek(shiftWeeks(-1, today))).toEqual({
      from: '2026-12-21',
      to: '2026-12-25',
    });
  });

  it('requests last week and this one for the dashboard', () => {
    const expected = { from: '2026-12-21', to: '2027-01-03' };

    expect(lastTwoWeeks(today)).toEqual(expected);
    expect(lastTwoWeeks(new Date(2027, 0, 3))).toEqual(expected);
  });

  it('keeps a Sunday in the week that ends on it', () => {
    expect(workingWeek(new Date(2027, 0, 3)).from).toBe('2026-12-28');
  });

  it('uses the local calendar date', () => {
    expect(toIsoDate(new Date(2026, 11, 31, 0, 5))).toBe('2026-12-31');
    expect(toIsoDate(new Date(2026, 11, 31, 23, 55))).toBe('2026-12-31');
  });
});

describe('labels', () => {
  it('follow the locale', () => {
    expect(formatWeek(today, 'fr')).toBe('28 déc. – 3 janv. 2027');
    expect(formatWeek(today, 'en')).toBe('Dec 28 – Jan 3, 2027');
    expect(formatDay('2026-12-29', 'fr')).toEqual({
      weekday: 'Mar',
      date: '29 déc.',
    });
    expect(formatDay('2026-12-29', 'en')).toEqual({
      weekday: 'Tue',
      date: 'Dec 29',
    });
  });

  it('capitalise the full date', () => {
    expect(formatFullDate(today, 'fr')).toBe('Jeudi 31 décembre 2026');
    expect(formatFullDate(today, 'en')).toBe('Thursday, December 31, 2026');
  });

  it('split a duration into hours and minutes', () => {
    expect(splitMinutes(488)).toEqual({ hours: '8', minutes: '08' });
    expect(splitMinutes(0)).toEqual({ hours: '0', minutes: '00' });
  });
});
