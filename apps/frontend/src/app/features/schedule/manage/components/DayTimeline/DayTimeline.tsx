import type { ScheduleDay } from '@/lib/api';
import { toMinutes, toPeriods } from '@/lib/schedule';
import './DayTimeline.scss';

const DAY_START = 6 * 60;
const DAY_END = 22 * 60;

/** Hours drawn on a 06:00–22:00 track, widened if some fall outside. */
export function DayTimeline({ day }: { day?: ScheduleDay }) {
  // Drops the periods being typed, whose times are empty or out of order.
  const periods = toPeriods(day)
    .map((period) => period.map(toMinutes))
    .filter(([start, end]) => end > start);
  const min = Math.min(DAY_START, ...periods.flat());
  const span = Math.max(DAY_END, ...periods.flat()) - min;

  return (
    <div className="day-timeline" aria-hidden="true">
      {periods.map(([start, end]) => (
        <span
          key={start}
          className="day-timeline__range"
          style={{
            left: `${((start - min) / span) * 100}%`,
            width: `${((end - start) / span) * 100}%`,
          }}
        />
      ))}
    </div>
  );
}
