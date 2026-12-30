import {
  assertValidSchedule,
  getScheduleWeekErrors,
  isValidTimezone,
  isValidWeek,
} from './schedule-validation';

const week = () =>
  ({
    MONDAY: [],
    TUESDAY: [],
    WEDNESDAY: [],
    THURSDAY: [],
    FRIDAY: [],
    SATURDAY: [],
    SUNDAY: [],
  }) as Record<string, unknown>;

const slot = (
  startTime: unknown,
  endTime: unknown,
  type: unknown = 'WORK',
) => ({
  type,
  startTime,
  endTime,
});
const errorsOf = (...monday: unknown[]) =>
  Object.fromEntries(
    Object.entries(getScheduleWeekErrors({ ...week(), MONDAY: monday })).map(
      ([field, { messages }]) => [
        field.replace('weeklySchedule[MONDAY]', ''),
        messages,
      ],
    ),
  );

describe('Schedule time validation', () => {
  it.each(['Europe/Paris', 'America/New_York', 'UTC'])(
    'accepts zone %s',
    (zone) => expect(isValidTimezone(zone)).toBe(true),
  );
  it.each(['', 'invalid/zone', '+02:00', null])(
    'refuses invalid zone %p',
    (zone) => expect(isValidTimezone(zone)).toBe(false),
  );

  it('accepts a week made only of days off', () => {
    expect(isValidWeek(week())).toBe(true);
  });

  it('accepts any number of periods, in any order and with gaps', () => {
    expect(
      errorsOf(
        slot('16:00', '18:00'),
        slot('8:00', '10:00'),
        slot('10:00', '10:15', 'BREAK'),
        slot('10:15', '12:30'),
        slot('12:30', '13:30', 'LUNCH'),
        slot('13:30', '15:00'),
        slot('15:00', '15:10', 'BREAK'),
      ),
    ).toEqual({});
  });

  it('takes a period without a type for work', () => {
    expect(errorsOf({ startTime: '09:00', endTime: '17:00' })).toEqual({});
  });

  it.each([
    ['a period crossing midnight', slot('22:00', '06:00'), '[0][endTime]'],
    ['an empty period', slot('12:00', '12:00'), '[0][endTime]'],
    ['a missing start', { endTime: '17:00' }, '[0][startTime]'],
    ['a bad time format', slot('9h', '17:00'), '[0][startTime]'],
    ['an unknown type', slot('09:00', '17:00', 'NAP'), '[0][type]'],
    ['a null type', slot('09:00', '17:00', null), '[0][type]'],
    ['an unknown key', { ...slot('09:00', '17:00'), extra: 1 }, '[0]'],
    ['a nested list', [slot('09:00', '17:00')], '[0]'],
  ])('rejects %s', (_label, period, field) => {
    expect(Object.keys(errorsOf(period))).toContain(field);
  });

  it('points an overlap to the period that starts too early', () => {
    expect(
      errorsOf(
        slot('12:30', '13:30', 'LUNCH'),
        slot('13:30', '17:00'),
        slot('09:00', '12:45'),
      ),
    ).toEqual({ '[0][startTime]': ['schedule_slot_overlap'] });
  });

  it('accepts a single lunch', () => {
    expect(
      errorsOf(
        slot('09:00', '12:00'),
        slot('12:00', '13:00', 'LUNCH'),
        slot('19:00', '20:00', 'LUNCH'),
      ),
    ).toEqual({ '[2][type]': ['schedule_lunch_already_set'] });
  });

  it('requires work on a day that is not off', () => {
    expect(errorsOf(slot('12:00', '13:00', 'LUNCH'))).toEqual({
      '': ['schedule_work_required'],
    });
  });

  it.each([
    ['an object instead of a list', slot('09:00', '17:00')],
    ['null instead of a list', null],
    ['a string instead of a list', '09:00'],
  ])('rejects %s', (_label, day) => {
    const value = week();
    value.MONDAY = day;
    expect(isValidWeek(value)).toBe(false);
  });

  it('rejects a missing day', () => {
    const value = week();
    delete value.SUNDAY;
    expect(getScheduleWeekErrors(value)).toEqual({
      'weeklySchedule[SUNDAY]': { messages: ['invalid_schedule_slots'] },
    });
  });

  it('checks each day independently', () => {
    const value = week();
    value.MONDAY = [slot('09:00', '17:00')];
    value.TUESDAY = [slot('09:00', '17:00')];
    expect(isValidWeek(value)).toBe(true);
  });

  it('points an out-of-order time to the exact input', () => {
    const value = week();
    value.MONDAY = [slot('09:00', '08:00')];
    expect(getScheduleWeekErrors(value)).toEqual({
      'weeklySchedule[MONDAY][0][endTime]': {
        messages: ['schedule_time_out_of_order'],
      },
    });
    expect(() => assertValidSchedule(value, 'UTC')).toThrow(
      expect.objectContaining({
        response: {
          message: 'validation_failed',
          data: { errors: getScheduleWeekErrors(value) },
        },
      }),
    );
  });

  it('reports every period in error', () => {
    expect(
      Object.keys(errorsOf(slot('09:00', '08:00'), slot('14:00', '13:00'))),
    ).toEqual(['[0][endTime]', '[1][endTime]']);
  });

  it('protects direct service calls as well as DTO validation', () => {
    expect(() => assertValidSchedule(week(), 'bogus')).toThrow();
    expect(() => assertValidSchedule({}, 'UTC')).toThrow();
  });
});
