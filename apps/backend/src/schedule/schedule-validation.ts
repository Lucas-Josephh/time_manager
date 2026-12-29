import { SCHEDULE_DAYS } from './schedule-week';
import { FieldErrorsBuilder } from '../common/validation/field-errors.builder';
import { ValidationException } from '../common/validation/validation.exception';
import type { FieldErrors } from '../common/validation/format-validation-errors';
import { TIME_PATTERN } from '../common/validation/time.pattern';

export function isValidTimezone(value: unknown): value is string {
  if (typeof value !== 'string' || !value || /^[+-]/.test(value)) return false;
  try {
    new Intl.DateTimeFormat('fr-FR', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const DAY_KEYS = ['startTime', 'lunchTime', 'backToWorkTime', 'endTime'];

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isTime(value: unknown): value is string {
  return typeof value === 'string' && TIME_PATTERN.test(value);
}

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':');
  return Number(hours) * 60 + Number(minutes);
}

/** Collect precise input names for every invalid or out-of-order time. */
export function getScheduleWeekErrors(
  value: unknown,
  field = 'weeklySchedule',
): FieldErrors {
  const errors = new FieldErrorsBuilder();
  if (!isObject(value))
    return errors.add(field, 'invalid_schedule_slots').toObject();

  for (const day of SCHEDULE_DAYS) {
    const entries = value[day];
    // A day holds at most one entry: empty is a day off.
    if (!Array.isArray(entries) || entries.length > 1) {
      errors.at(field, day).add('invalid_schedule_slots');
      continue;
    }
    if (entries.length === 0) continue;
    const entry: unknown = entries[0];
    if (
      !isObject(entry) ||
      Object.keys(entry).some((key) => !DAY_KEYS.includes(key))
    ) {
      errors.at(field, day, 0).add('invalid_schedule_slots');
      continue;
    }

    // The break is optional, but its two times go together.
    const hasBreak = entry.lunchTime != null || entry.backToWorkTime != null;
    const keys = hasBreak ? DAY_KEYS : ['startTime', 'endTime'];
    const invalid = keys.filter((key) => !isTime(entry[key]));
    for (const key of invalid)
      errors.at(field, day, 0, key).add('invalid_schedule_slots');
    if (invalid.length) continue;

    // Times must strictly increase, so a day never crosses midnight.
    let previous = timeToMinutes(entry.startTime as string);
    for (const key of keys.slice(1)) {
      const current = timeToMinutes(entry[key] as string);
      if (current <= previous)
        errors.at(field, day, 0, key).add('schedule_time_out_of_order');
      previous = current;
    }
  }
  return errors.toObject();
}

export function isValidWeek(value: unknown): boolean {
  return Object.keys(getScheduleWeekErrors(value)).length === 0;
}

export function assertValidSchedule(week: unknown, timezone: unknown): void {
  if (!isValidTimezone(timezone))
    throw ValidationException.forField('timezone', 'invalid_schedule_timezone');
  const errors = getScheduleWeekErrors(week);
  if (Object.keys(errors).length) throw new ValidationException(errors);
}
