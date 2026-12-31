import type { ScheduleDay } from '@/lib/api';
import { toMinutes } from '@/lib/schedule';
import '../../../components/DayColumn/DayColumn.scss';
import './DayTimeline.scss';

const DAY_START = 6 * 60;
const DAY_END = 22 * 60;

/** Periods drawn on a 06:00–22:00 track, widened if some fall outside. */
export function DayTimeline({ day }: { day: ScheduleDay }) {
  // Drops the periods being typed, whose times are empty or out of order.
  const periods = day
    .map(({ type, startTime, endTime }) => ({
      type,
      start: toMinutes(startTime),
      end: toMinutes(endTime),
    }))
    .filter(({ start, end }) => end > start);
  const min = Math.min(DAY_START, ...periods.map(({ start }) => start));
  const span = Math.max(DAY_END, ...periods.map(({ end }) => end)) - min;

  return (
    <div className="day-timeline" aria-hidden="true">
      {periods.map(({ type, start, end }, index) => (
        <span
          key={index}
          className={`day-timeline__range period--${type.toLowerCase()}`}
          style={{
            left: `${((start - min) / span) * 100}%`,
            width: `${((end - start) / span) * 100}%`,
          }}
        />
      ))}
    </div>
  );
}
