import { ConfigService } from '@nestjs/config';
import { readClockLimits } from './clock-limits';

const read = (daily?: string, span?: string) =>
  readClockLimits({
    get: (name: string) => (name === 'CLOCK_MAX_DAILY_HOURS' ? daily : span),
  } as unknown as ConfigService);
const hours = (count: number) => count * 3_600_000;

describe('readClockLimits', () => {
  it.each([[undefined], ['']])(
    'uses the legal limits when set to %p',
    (value) => {
      expect(read(value, value)).toEqual({
        maxDailyMs: hours(10),
        maxDaySpanMs: hours(13),
      });
    },
  );

  it('reads custom hours, decimals included', () => {
    expect(read('10.5', '12')).toEqual({
      maxDailyMs: hours(10.5),
      maxDaySpanMs: hours(12),
    });
  });

  it.each(['ten', '0', '-1', '25', 'Infinity'])('rejects %p', (value) => {
    expect(() => read(value)).toThrow('CLOCK_MAX_DAILY_HOURS');
    expect(() => read(undefined, value)).toThrow('CLOCK_MAX_DAY_SPAN_HOURS');
  });

  it('rejects a day span below the daily limit', () => {
    expect(() => read('12', '11')).toThrow('must not be below');
  });
});
