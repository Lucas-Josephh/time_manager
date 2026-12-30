import { Fragment } from 'react';
import { Plus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ScheduleDay } from '@/lib/api';
import './DayHours.scss';

export const LUNCH = { lunchTime: '12:00', backToWorkTime: '13:00' };

/** Start and end of a day, around an optional break. */
export function DayHours({
  label,
  hours,
  hasError,
  onChange,
}: {
  /** Weekday, to tell the inputs of each day apart. */
  label: string;
  hours: ScheduleDay;
  hasError: (time: keyof ScheduleDay) => boolean;
  onChange: (hours: ScheduleDay) => void;
}) {
  const t = useTranslations('SchedulePage.editor');
  const hasBreak = hours.lunchTime !== null;
  const periods = hasBreak
    ? ([
        ['startTime', 'lunchTime'],
        ['backToWorkTime', 'endTime'],
      ] as const)
    : ([['startTime', 'endTime']] as const);

  return (
    <>
      {periods.map((period, index) => (
        <Fragment key={period[0]}>
          {index > 0 && (
            <button
              type="button"
              className="day-hours__break"
              aria-label={`${t('removeBreak')}, ${label}`}
              title={t('removeBreak')}
              onClick={() =>
                onChange({ ...hours, lunchTime: null, backToWorkTime: null })
              }
            >
              {t('break')}
              <X size={13} aria-hidden="true" />
            </button>
          )}
          <span
            className={`day-hours__slot${period.some(hasError) ? ' day-hours__slot--error' : ''}`}
          >
            {period.map((time, position) => (
              <Fragment key={time}>
                {position > 0 && <span aria-hidden="true">–</span>}
                <input
                  type="time"
                  aria-label={`${label}, ${t(`times.${time}`)}`}
                  aria-invalid={hasError(time)}
                  title={t(`times.${time}`)}
                  value={hours[time] ?? ''}
                  onChange={(event) =>
                    onChange({ ...hours, [time]: event.target.value })
                  }
                />
              </Fragment>
            ))}
          </span>
        </Fragment>
      ))}
      {!hasBreak && (
        <button
          type="button"
          className="day-hours__break"
          aria-label={`${t('addBreak')}, ${label}`}
          onClick={() => onChange({ ...hours, ...LUNCH })}
        >
          <Plus size={13} aria-hidden="true" />
          {t('addBreak')}
        </button>
      )}
    </>
  );
}
