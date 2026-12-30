import type { Week } from '@/lib/schedule';
import { addDays, mondayOf } from '@/lib/timesheet';
import { DayColumn } from '../DayColumn/DayColumn';
import './WeekGrid.scss';

/** One column per day, dated when `monday` is given. */
export function WeekGrid({ week, monday }: { week: Week; monday?: Date }) {
  const start = monday ?? mondayOf(new Date());

  return (
    <div className="week-grid">
      {week.map((day, index) => (
        <DayColumn
          key={index}
          day={day}
          date={addDays(start, index)}
          showDate={Boolean(monday)}
        />
      ))}
    </div>
  );
}
