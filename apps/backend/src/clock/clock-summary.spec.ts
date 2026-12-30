import { DayOfWeek } from '../generated/prisma/enums';
import { isLunchBreak, summarizeDay } from './clock-summary';
import { toInstant } from './local-time';

const timezone = 'Europe/Paris';
const tuesday = '2026-12-29';
const nextDay = new Date('2026-12-30T12:00:00Z');
const maxDailyMs = 10 * 3_600_000;

const at = (time: string, date = tuesday) => toInstant(date, time, timezone);
/** A day of work: arrival, departure and, optionally, the lunch break. */
const session = (
  start: string,
  end: string | null,
  lunch?: { from: string; to: string | null },
  date = tuesday,
) => ({
  startedAt: at(start, date),
  lunchAt: lunch ? at(lunch.from, date) : null,
  backToWorkAt: lunch?.to ? at(lunch.to, date) : null,
  endedAt: end ? at(end, date) : null,
});
const assignment = (
  timeSlots: { startTime: string; endTime: string }[],
  effectiveFrom = new Date('2026-01-01T00:00:00Z'),
) => ({
  effectiveFrom,
  workSchedule: {
    timezone,
    days: [{ dayOfWeek: DayOfWeek.TUESDAY, timeSlots }],
  },
});
const withBreak = assignment([
  { startTime: '9:00', endTime: '12:00' },
  { startTime: '13:00', endTime: '17:00' },
]);
const withoutBreak = assignment([{ startTime: '09:00', endTime: '13:00' }]);

const summarize = (
  sessions: ReturnType<typeof session>[],
  assignments = [withBreak],
  now = nextDay,
) => summarizeDay(tuesday, sessions, assignments, now, maxDailyMs);

describe('summarizeDay', () => {
  it('summarizes a day from the four clocked times of its session', () => {
    expect(
      summarize([session('09:02', '17:12', { from: '12:04', to: '13:01' })]),
    ).toEqual({
      date: tuesday,
      clockIn: at('09:02'),
      lunchStart: at('12:04'),
      lunchEnd: at('13:01'),
      clockOut: at('17:12'),
      // 09:02 to 12:04, then 13:01 to 17:12.
      workedMinutes: 433,
      // 9:00 to 12:00, then 13:00 to 17:00.
      plannedMinutes: 420,
      status: 'completed',
    });
  });

  it('leaves the lunch empty while it is not clocked', () => {
    expect(summarize([session('09:00', '17:00')])).toMatchObject({
      lunchStart: null,
      lunchEnd: null,
      workedMinutes: 480,
      status: 'completed',
    });
  });

  it('only counts the morning while the lunch break is not over', () => {
    expect(
      summarize([session('09:00', null, { from: '12:00', to: null })]),
    ).toMatchObject({
      lunchStart: at('12:00'),
      lunchEnd: null,
      clockOut: null,
      workedMinutes: 180,
      status: 'missing',
    });
  });

  it('is missing when a past session is still open, which is not counted', () => {
    expect(
      summarize([session('09:00', '12:00'), session('13:00', null)]),
    ).toMatchObject({ clockOut: null, workedMinutes: 180, status: 'missing' });
  });

  it('does not count a cancelled session, even with a clocked lunch break', () => {
    const cancelled = {
      ...session('09:00', null, { from: '12:00', to: null }),
      cancelledAt: at('23:00'),
    };

    expect(summarize([cancelled])).toMatchObject({
      lunchStart: null,
      workedMinutes: 0,
      status: 'missing',
    });
  });

  it('is missing when any clock-out was forgotten, even if a later one was not', () => {
    expect(
      summarize([session('07:00', null), session('21:00', '22:00')]),
    ).toMatchObject({ workedMinutes: 60, status: 'missing' });
  });

  it('asks to review a day above the limit, even before it ends', () => {
    const long = [session('08:00', '19:01', { from: '13:00', to: '14:00' })];

    expect(summarize(long)).toMatchObject({
      workedMinutes: 601,
      status: 'review',
    });
    expect(summarize(long, [withBreak], at('19:30')).status).toBe('review');
    expect(
      summarize([session('08:00', '19:00', { from: '13:00', to: '14:00' })])
        .status,
    ).toBe('completed');
  });

  it('expects a clocking on past working days only', () => {
    expect(summarize([]).status).toBe('missing');
    expect(summarize([], [assignment([])]).status).toBeNull();
    expect(summarize([], []).status).toBeNull();
    expect(
      summarize([session('09:00', null)], [withBreak], at('12:30')).status,
    ).toBeNull();
  });

  it('gives the planned time without the break, and none on a day off', () => {
    const planned = (assignments: ReturnType<typeof assignment>[]) =>
      summarize([], assignments).plannedMinutes;

    expect(planned([withBreak])).toBe(420);
    expect(planned([withoutBreak])).toBe(240);
    expect(planned([assignment([])])).toBe(0);
    expect(planned([])).toBe(0);
  });

  it('uses the schedule in force on the day', () => {
    const later = assignment([], at('00:00', '2026-12-30'));

    expect(summarize([], [withBreak, later]).status).toBe('missing');
  });

  it('attaches a session to its local day, not to its UTC day', () => {
    // 00:30 in Paris is still the previous day in UTC.
    const night = session('00:30', '01:30');

    expect(summarize([night]).workedMinutes).toBe(60);
    expect(
      summarizeDay('2026-12-28', [night], [withBreak], nextDay, maxDailyMs)
        .workedMinutes,
    ).toBe(0);
  });
});

describe('isLunchBreak', () => {
  const { workSchedule } = withBreak;

  it.each([
    ['12:00', true],
    ['12:30', true],
    ['12:59', true],
    ['11:59', false],
    ['13:00', false],
    ['17:30', false],
  ])('at %s on a planned day: %s', (time, expected) => {
    expect(isLunchBreak(at(time), workSchedule)).toBe(expected);
  });

  it('is never a break without one in the planning', () => {
    expect(isLunchBreak(at('12:30'), withoutBreak.workSchedule)).toBe(false);
  });

  it('reads the planning in its own time zone', () => {
    // 12:30 in Paris is 11:30 in UTC.
    expect(isLunchBreak(new Date('2026-12-29T11:30:00Z'), workSchedule)).toBe(
      true,
    );
  });
});

describe('toInstant', () => {
  it('follows daylight-saving changes', () => {
    expect(toInstant('2026-03-29', '00:00', timezone).toISOString()).toBe(
      '2026-03-28T23:00:00.000Z',
    );
    expect(toInstant('2026-03-30', '00:00', timezone).toISOString()).toBe(
      '2026-03-29T22:00:00.000Z',
    );
  });
});
