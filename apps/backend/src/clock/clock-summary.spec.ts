import { DayOfWeek } from '../generated/prisma/enums';
import { summarizeDay } from './clock-summary';
import { toInstant } from './local-time';

const timezone = 'Europe/Paris';
const tuesday = '2026-12-29';
const nextDay = new Date('2026-12-30T12:00:00Z');
const maxDailyMs = 10 * 3_600_000;

const at = (time: string, date = tuesday) => toInstant(date, time, timezone);
const session = (start: string, end: string | null, date = tuesday) => ({
  startedAt: at(start, date),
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
  it('summarizes a day, ignoring the gaps outside the planned break', () => {
    expect(
      summarize([
        session('09:02', '10:30'),
        session('10:45', '12:04'),
        session('13:01', '17:12'),
        session('22:01', '22:02'),
      ]),
    ).toEqual({
      date: tuesday,
      clockIn: at('09:02'),
      lunchStart: at('12:04'),
      lunchEnd: at('13:01'),
      clockOut: at('22:02'),
      workedMinutes: 419,
      plannedMinutes: 420,
      status: 'completed',
    });
  });

  it('keeps the clocked times of a break taken slightly off schedule', () => {
    expect(
      summarize([session('08:58', '11:58'), session('13:02', '16:55')]),
    ).toMatchObject({
      lunchStart: at('11:58'),
      lunchEnd: at('13:02'),
      status: 'completed',
    });
  });

  it.each([
    ['no gap covers the planned break', [withBreak]],
    ['the schedule has no break', [withoutBreak]],
    ['there is no schedule', []],
  ])('leaves the lunch empty when %s', (_case, assignments) => {
    expect(
      summarize(
        [session('09:00', '15:00'), session('15:10', '17:00')],
        assignments,
      ),
    ).toMatchObject({ lunchStart: null, lunchEnd: null, status: 'completed' });
  });

  it('is missing when a past session is still open, which is not counted', () => {
    expect(
      summarize([session('09:00', '12:00'), session('13:00', null)]),
    ).toMatchObject({
      lunchStart: at('12:00'),
      clockOut: null,
      workedMinutes: 180,
      status: 'missing',
    });
  });

  it('is missing when any clock-out was forgotten, even if a later one was not', () => {
    expect(
      summarize([session('07:00', null), session('21:00', '22:00')]),
    ).toMatchObject({ workedMinutes: 60, status: 'missing' });
  });

  it('asks to review a day above the limit, even before it ends', () => {
    const long = [session('08:00', '13:00'), session('14:00', '19:01')];

    expect(summarize(long)).toMatchObject({
      workedMinutes: 601,
      status: 'review',
    });
    expect(summarize(long, [withBreak], at('19:30')).status).toBe('review');
    expect(
      summarize([session('08:00', '13:00'), session('14:00', '19:00')]).status,
    ).toBe('completed');
  });

  it('expects a clocking on past working days only', () => {
    expect(summarize([]).status).toBe('missing');
    expect(summarize([], [assignment([])]).status).toBeNull();
    expect(summarize([], []).status).toBeNull();
    expect(
      summarize([session('09:00', '12:00')], [withBreak], at('12:30')).status,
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
