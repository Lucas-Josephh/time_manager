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

const fullDay = {
  startTime: '09:00',
  lunchTime: '12:30',
  backToWorkTime: '13:30',
  endTime: '17:00',
};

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

  it('accepts a day with a break and a continuous day', () => {
    const value = week();
    value.MONDAY = [fullDay];
    value.TUESDAY = [{ startTime: '09:00', endTime: '17:00' }];
    value.WEDNESDAY = [
      {
        startTime: '09:00',
        lunchTime: null,
        backToWorkTime: null,
        endTime: '17:00',
      },
    ];
    expect(isValidWeek(value)).toBe(true);
  });

  it.each([
    ['a day crossing midnight', { startTime: '22:00', endTime: '06:00' }],
    ['an empty day', { startTime: '12:00', endTime: '12:00' }],
    ['a break after the end', { ...fullDay, lunchTime: '18:00' }],
    ['a return before the break', { ...fullDay, backToWorkTime: '12:00' }],
    ['a lunch without return', { ...fullDay, backToWorkTime: null }],
    ['a return without lunch', { ...fullDay, lunchTime: undefined }],
    ['a missing start', { endTime: '17:00' }],
    ['an unknown key', { ...fullDay, extra: '10:00' }],
    ['a bad time format', { ...fullDay, startTime: '9h' }],
    ['a nested list', [{ startTime: '09:00', endTime: '17:00' }]],
  ])('rejects %s', (_label, day) => {
    const value = week();
    value.MONDAY = [day];
    expect(isValidWeek(value)).toBe(false);
  });

  it.each([
    ['an object instead of a list', fullDay],
    ['null instead of a list', null],
    ['a string instead of a list', '09:00'],
  ])('rejects %s', (_label, day) => {
    const value = week();
    value.MONDAY = day;
    expect(isValidWeek(value)).toBe(false);
  });

  it('rejects a day with more than one entry', () => {
    const value = week();
    value.MONDAY = [fullDay, fullDay];
    expect(getScheduleWeekErrors(value)).toEqual({
      'weeklySchedule[MONDAY]': { messages: ['invalid_schedule_slots'] },
    });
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
    value.MONDAY = [fullDay];
    value.TUESDAY = [fullDay];
    expect(isValidWeek(value)).toBe(true);
  });

  it('points an out-of-order time to the exact input', () => {
    const value = week();
    value.MONDAY = [{ ...fullDay, endTime: '08:00' }];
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

  it('reports every time that does not follow the previous one', () => {
    const value = week();
    value.MONDAY = [
      {
        startTime: '09:00',
        lunchTime: '08:00',
        backToWorkTime: '07:00',
        endTime: '17:00',
      },
    ];
    expect(Object.keys(getScheduleWeekErrors(value))).toEqual([
      'weeklySchedule[MONDAY][0][lunchTime]',
      'weeklySchedule[MONDAY][0][backToWorkTime]',
    ]);
  });

  it('protects direct service calls as well as DTO validation', () => {
    expect(() => assertValidSchedule(week(), 'bogus')).toThrow();
    expect(() => assertValidSchedule({}, 'UTC')).toThrow();
  });
});
