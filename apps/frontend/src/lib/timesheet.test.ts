import { describe, expect, it } from 'vitest';
import {
  formatDay,
  formatFullDate,
  formatWeek,
  lastTwoWeeks,
  shiftWeeks,
  splitMinutes,
  toIsoDate,
  formatRecentDay,
} from './timesheet';

// Thursday 31 December 2026.
const today = new Date(2026, 11, 31, 10, 0);

describe('week navigation', () => {
  it('requests last week and this one', () => {
    const expected = { from: '2026-12-21', to: '2027-01-03' };

    expect(lastTwoWeeks(today)).toEqual(expected);
    expect(lastTwoWeeks(new Date(2027, 0, 3))).toEqual(expected);
    expect(lastTwoWeeks(shiftWeeks(-1, today))).toEqual({
      from: '2026-12-14',
      to: '2026-12-27',
    });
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

describe('formatRecentDay', () => {
  const now = new Date(2026, 11, 30, 9);
  const label = (day: Date) => formatRecentDay(day.toISOString(), now, 'fr');

  it('names today and yesterday, then gives the date', () => {
    expect(label(new Date(2026, 11, 30, 0, 5))).toBe('Aujourd’hui');
    expect(label(new Date(2026, 11, 29, 23, 55))).toBe('Hier');
    expect(label(new Date(2026, 11, 28, 12))).toBe('Lundi 28 déc.');
  });
});
