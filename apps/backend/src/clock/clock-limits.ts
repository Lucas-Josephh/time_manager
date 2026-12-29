import type { ConfigService } from '@nestjs/config';

const HOUR_IN_MS = 3_600_000;

export type ClockLimits = {
  /** Worked time of a day above which it has to be checked. */
  maxDailyMs: number;
  /** Time since the first arrival of the day after which an open session is a forgotten clock-out. */
  maxDaySpanMs: number;
};

function readHours(config: ConfigService, name: string, fallback: number) {
  const value = config.get<string>(name)?.trim();
  if (!value) return fallback;

  const hours = Number(value);
  if (!(hours > 0 && hours <= 24)) {
    throw new Error(
      `${name} must be a number of hours above 0 and up to 24, received "${value}".`,
    );
  }
  return hours;
}

/** Defaults follow French law: 10 hours of work a day and 11 hours of rest. */
export function readClockLimits(config: ConfigService): ClockLimits {
  const daily = readHours(config, 'CLOCK_MAX_DAILY_HOURS', 10);
  const span = readHours(config, 'CLOCK_MAX_DAY_SPAN_HOURS', 13);
  if (span < daily) {
    throw new Error(
      `CLOCK_MAX_DAY_SPAN_HOURS (${span}) must not be below CLOCK_MAX_DAILY_HOURS (${daily}).`,
    );
  }
  return { maxDailyMs: daily * HOUR_IN_MS, maxDaySpanMs: span * HOUR_IN_MS };
}
