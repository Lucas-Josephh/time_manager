import { describe, expect, it } from 'vitest';
import type { ClockSession, DailyEntry } from '@/lib/api';
import { buildWeek, formatWeek, shiftWeeks, weekRange } from './timesheet';

// Thursday 31 December 2026.
const today = new Date(2026, 11, 31, 10, 0);
const at = (day: number, time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(2026, 11, day, hours, minutes).toISOString();
};
const entry = (day: number, times: Partial<DailyEntry>): DailyEntry => ({
  id: `entry-${day}`,
  start_first: null,
  lunch_first: null,
  back_first: null,
  end_first: null,
  createdAt: at(day, '08:30'),
  updatedAt: at(day, '08:30'),
  ...times,
});

const session = (day: number, startedAt: string, worked: string): ClockSession => ({
  id: `session-${day}-${startedAt}`,
  startedAt: at(day, startedAt),
  endedAt: at(day, '17:30'),
  // Midnight of the day plus the time worked so far.
  globalInDay: new Date(
    new Date(2026, 11, day).getTime() +
      Number(worked.split(':')[0]) * 3_600_000 +
      Number(worked.split(':')[1]) * 60_000,
  ).toISOString(),
});

describe('buildWeek', () => {
  it('lists Monday to Friday of the current week', () => {
    const week = buildWeek([], [], today);

    expect(week.map((row) => row.weekday)).toEqual([
      'Lun',
      'Mar',
      'Mer',
      'Jeu',
      'Ven',
    ]);
    expect(week[0].date).toBe('28 Dec');
    expect(week[4].date).toBe('1 Jan');
  });

  it('fills a complete day and computes the time worked', () => {
    const [monday] = buildWeek(
      [
        entry(28, {
          start_first: at(28, '08:30'),
          lunch_first: at(28, '12:00'),
          back_first: at(28, '13:00'),
          end_first: at(28, '17:30'),
        }),
      ],
      [],
      today,
    );

    expect(monday).toMatchObject({
      clockIn: '08:30',
      lunchStart: '12:00',
      lunchEnd: '13:00',
      clockOut: '17:30',
      status: 'completed',
    });
  });

  it('marks a past day with a missing time, or no entry, as missing', () => {
    const week = buildWeek(
      [entry(29, { start_first: at(29, '08:42'), lunch_first: at(29, '12:00') })],
      [],
      today,
    );

    expect(week[0]).toMatchObject({ clockIn: null, status: 'missing' });
    expect(week[1]).toMatchObject({ clockOut: null, status: 'missing' });
  });

  it('does not flag today or the days to come', () => {
    const week = buildWeek([entry(31, { start_first: at(31, '08:30') })], [], today);

    expect(week[3].status).toBeNull();
    expect(week[4].status).toBeNull();
  });
});

describe('worked time', () => {
  it('is the globalInDay of the last session of the day', () => {
    const week = buildWeek(
      [],
      [
        session(28, '08:30', '03:30'),
        session(28, '13:00', '08:00'),
        session(29, '08:26', '08:08'),
      ],
      today,
    );

    expect(week[0].worked).toBe('8h 00m');
    expect(week[1].worked).toBe('8h 08m');
  });

  it('is empty without a session, or when nothing was worked', () => {
    const week = buildWeek([], [session(29, '08:00', '00:00')], today);

    expect(week[0].worked).toBeNull();
    expect(week[1].worked).toBeNull();
  });
});

describe('week navigation', () => {
  it('flags the row of today', () => {
    const week = buildWeek([], [], today);

    expect(week.map((row) => row.isToday)).toEqual([
      false,
      false,
      false,
      true,
      false,
    ]);
  });

  it('shows a past week without flagging today, every day being past', () => {
    const lastWeek = shiftWeeks(-1, today);
    const week = buildWeek([], [], lastWeek, today);

    expect(week[0].date).toBe('21 Dec');
    expect(week.some((row) => row.isToday)).toBe(false);
    expect(week.every((row) => row.status === 'missing')).toBe(true);
  });

  it('labels the week from Monday to Sunday', () => {
    expect(formatWeek(today)).toBe('28 Dec – 3 Jan 2027');
    expect(weekRange(shiftWeeks(-1, today)).from).toEqual(new Date(2026, 11, 21));
  });
});
