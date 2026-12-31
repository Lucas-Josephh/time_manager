import { ChevronDown, Plus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  PERIOD_TYPES,
  type PeriodType,
  type ScheduleDay,
  type SchedulePeriod,
} from '@/lib/api';
import { nextPeriod } from '@/lib/schedule';
import { PeriodIcon } from '../../../components/PeriodIcon/PeriodIcon';
import '../../../components/DayColumn/DayColumn.scss';
import './DayHours.scss';

const TIMES = ['startTime', 'endTime'] as const;

/** The periods of a day, each with its category; as many as needed. */
export function DayHours({
  label,
  day,
  hasError,
  onChange,
}: {
  /** Weekday, to tell the inputs of each day apart. */
  label: string;
  day: ScheduleDay;
  hasError: (index: number, field?: keyof SchedulePeriod) => boolean;
  onChange: (day: ScheduleDay) => void;
}) {
  const t = useTranslations('SchedulePage');
  const hasLunch = day.some(({ type }) => type === 'LUNCH');

  const update = (index: number, change: Partial<SchedulePeriod>) =>
    onChange(
      day.map((period, position) =>
        position === index ? { ...period, ...change } : period,
      ),
    );

  return (
    <>
      {day.map((period, index) => {
        const name = `${label}, ${t('editor.period', { number: index + 1 })}`;
        return (
          <div
            key={index}
            role="group"
            aria-label={name}
            className={`day-hours__period period--${period.type.toLowerCase()}${hasError(index) ? ' day-hours__period--error' : ''}`}
          >
            {/* The list lies over the pictogram: it names each category. */}
            <span className="day-hours__type">
              <PeriodIcon type={period.type} />
              <ChevronDown size={12} aria-hidden="true" />
              <select
                title={t(`periodTypes.${period.type}`)}
                aria-label={`${name}, ${t('editor.category')}`}
                aria-invalid={hasError(index, 'type')}
                value={period.type}
                onChange={(event) =>
                  update(index, { type: event.target.value as PeriodType })
                }
              >
                {PERIOD_TYPES.map((type) => (
                  <option
                    key={type}
                    value={type}
                    // One lunch a day.
                    disabled={
                      type === 'LUNCH' && hasLunch && period.type !== 'LUNCH'
                    }
                  >
                    {t(`periodTypes.${type}`)}
                  </option>
                ))}
              </select>
            </span>
            {TIMES.map((time) => (
              <input
                key={time}
                type="time"
                aria-label={`${name}, ${t(`editor.times.${time}`)}`}
                aria-invalid={hasError(index, time)}
                title={t(`editor.times.${time}`)}
                value={period[time]}
                onChange={(event) =>
                  update(index, { [time]: event.target.value })
                }
              />
            ))}
            {day.length > 1 && (
              <button
                type="button"
                aria-label={`${t('editor.removePeriod')}, ${name}`}
                title={t('editor.removePeriod')}
                onClick={() =>
                  onChange(day.filter((_, position) => position !== index))
                }
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        );
      })}
      <button
        type="button"
        className="day-hours__add"
        aria-label={`${t('editor.addPeriod')}, ${label}`}
        onClick={() => onChange([...day, nextPeriod(day)])}
      >
        <Plus size={13} aria-hidden="true" />
        {t('editor.addPeriod')}
      </button>
    </>
  );
}
