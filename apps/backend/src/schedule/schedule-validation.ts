import { TimeSlotType } from '../generated/prisma/enums';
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

const SLOT_TIMES = ['startTime', 'endTime'];
const SLOT_KEYS = ['type', ...SLOT_TIMES];
const SLOT_TYPES: unknown[] = Object.values(TimeSlotType);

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

type ErrorsAt = (...path: (string | number)[]) => {
  add: (code: string) => unknown;
};

/**
 * A day holds any number of periods, given in any order. They cannot overlap,
 * one of them is work and at most one is the lunch.
 */
function addDayErrors(slots: unknown[], errorsAt: ErrorsAt): void {
  const types: unknown[] = [];
  const periods: { index: number; start: number; end: number }[] = [];

  for (const [index, slot] of slots.entries()) {
    if (
      !isObject(slot) ||
      Object.keys(slot).some((key) => !SLOT_KEYS.includes(key))
    ) {
      errorsAt(index).add('invalid_schedule_slots');
      continue;
    }

    const { type = TimeSlotType.WORK } = slot;
    if (!SLOT_TYPES.includes(type))
      errorsAt(index, 'type').add('invalid_schedule_slots');
    else if (type === TimeSlotType.LUNCH && types.includes(type))
      errorsAt(index, 'type').add('schedule_lunch_already_set');
    types.push(type);

    const invalid = SLOT_TIMES.filter((key) => !isTime(slot[key]));
    for (const key of invalid)
      errorsAt(index, key).add('invalid_schedule_slots');
    if (invalid.length) continue;

    const start = timeToMinutes(slot.startTime as string);
    const end = timeToMinutes(slot.endTime as string);
    // The end comes after the start, so a period never crosses midnight.
    if (end <= start)
      errorsAt(index, 'endTime').add('schedule_time_out_of_order');
    else periods.push({ index, start, end });
  }

  periods.sort((a, b) => a.start - b.start);
  for (const [position, { index, start }] of periods.entries()) {
    if (position > 0 && start < periods[position - 1].end)
      errorsAt(index, 'startTime').add('schedule_slot_overlap');
  }
  if (types.length > 0 && !types.includes(TimeSlotType.WORK))
    errorsAt().add('schedule_work_required');
}

/** Collect precise input names for every invalid, misplaced or misused period. */
export function getScheduleWeekErrors(
  value: unknown,
  field = 'weeklySchedule',
): FieldErrors {
  const errors = new FieldErrorsBuilder();
  if (!isObject(value))
    return errors.add(field, 'invalid_schedule_slots').toObject();

  for (const day of SCHEDULE_DAYS) {
    const slots = value[day];
    if (Array.isArray(slots))
      addDayErrors(slots, (...path) => errors.at(field, day, ...path));
    else errors.at(field, day).add('invalid_schedule_slots');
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
