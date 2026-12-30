import {
  DAYS_OF_WEEK,
  type ScheduleDay,
  type SchedulePeriod,
  type WeeklySchedule,
} from '@/lib/api';

/** Monday to Sunday; an empty day is off. */
export type Week = ScheduleDay[];

export const toWeek = (schedule: WeeklySchedule): Week =>
  DAYS_OF_WEEK.map((day) => schedule[day]);

export function toMinutes(time: string) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/** Work only. A period whose times are being typed counts for nothing. */
export const plannedMinutes = (week: Week): number =>
  week
    .flat()
    .filter(({ type }) => type === 'WORK')
    .reduce((total, { startTime, endTime }) => {
      const minutes = toMinutes(endTime) - toMinutes(startTime);
      return total + (Math.max(0, minutes) || 0);
    }, 0);

/** How many days of the week are worked. */
export const workedDays = (week: Week): number =>
  week.filter((day) => day.length > 0).length;

/** The time one hour later, within the day. */
function hourAfter(time: string) {
  if (!time) return '';
  const [hours, minutes] = time.split(':');
  return hours === '23'
    ? '23:59'
    : `${String(+hours + 1).padStart(2, '0')}:${minutes}`;
}

/** A period to add to a day: it follows the last one, breaks alternate with work. */
export function nextPeriod(day: ScheduleDay): SchedulePeriod {
  const last = [...day]
    .sort((a, b) => a.endTime.localeCompare(b.endTime))
    .at(-1);
  const startTime = last?.endTime ?? '09:00';
  const pause = day.some(({ type }) => type === 'LUNCH') ? 'BREAK' : 'LUNCH';
  return {
    type: last?.type === 'WORK' ? pause : 'WORK',
    startTime,
    endTime: hourAfter(startTime),
  };
}
