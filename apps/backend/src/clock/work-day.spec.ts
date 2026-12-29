import { calendarDay, isSameDay, startOfDay } from './work-day';

describe('work day helpers', () => {
  it.each([
    ['2026-12-29T10:30:00Z', 'Europe/Paris', '2026-12-28T23:00:00.000Z'],
    ['2026-07-15T10:30:00Z', 'Europe/Paris', '2026-07-14T22:00:00.000Z'],
    ['2026-12-29T23:30:00Z', 'Europe/Paris', '2026-12-29T23:00:00.000Z'],
    ['2026-12-29T10:00:00Z', 'America/New_York', '2026-12-29T05:00:00.000Z'],
    ['2026-12-29T10:30:00Z', 'UTC', '2026-12-29T00:00:00.000Z'],
  ])('starts the day of %s in %s at %s', (instant, zone, expected) => {
    expect(startOfDay(new Date(instant), zone).toISOString()).toBe(expected);
  });

  it('handles the day the clocks change', () => {
    // Paris moves to summer time on 2026-03-29 at 02:00.
    expect(
      startOfDay(
        new Date('2026-03-29T15:00:00Z'),
        'Europe/Paris',
      ).toISOString(),
    ).toBe('2026-03-28T23:00:00.000Z');
    expect(
      startOfDay(
        new Date('2026-03-30T15:00:00Z'),
        'Europe/Paris',
      ).toISOString(),
    ).toBe('2026-03-29T22:00:00.000Z');
  });

  it('compares days in the given zone, not in UTC', () => {
    const late = new Date('2026-12-29T23:30:00Z');
    const early = new Date('2026-12-30T00:30:00Z');
    expect(calendarDay(late, 'Europe/Paris')).toBe('2026-12-30');
    expect(isSameDay(late, early, 'Europe/Paris')).toBe(true);
    expect(isSameDay(late, early, 'UTC')).toBe(false);
  });
});
