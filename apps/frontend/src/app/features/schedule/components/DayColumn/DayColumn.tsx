import { useLocale, useTranslations } from 'next-intl';
import type { ScheduleDay } from '@/lib/api';
import { plannedMinutes, toPeriods } from '@/lib/schedule';
import { splitMinutes, toIsoDate } from '@/lib/timesheet';
import './DayColumn.scss';

/** One day of a week; a weekly pattern has weekdays but no dates. */
export function DayColumn({
  day,
  date,
  showDate,
}: {
  /** Undefined on a day off. */
  day?: ScheduleDay;
  date: Date;
  showDate: boolean;
}) {
  const t = useTranslations('SchedulePage');
  const common = useTranslations('Common');
  const locale = useLocale();
  const isToday = showDate && toIsoDate(date) === toIsoDate(new Date());
  const isWeekend = date.getDay() % 6 === 0;
  const kind = day ? 'work' : isWeekend ? 'weekend' : 'off';

  return (
    <article
      className={`day-column${isToday ? ' day-column--today' : ''}`}
      aria-current={isToday ? 'date' : undefined}
    >
      <header className="day-column-head">
        <div>
          <h3 className="day-column-head__name">
            {date.toLocaleDateString(locale, { weekday: 'short' })}
          </h3>
          {showDate && (
            <p className="day-column-head__date">
              {date.toLocaleDateString(locale, {
                day: 'numeric',
                month: 'short',
              })}
            </p>
          )}
        </div>
        {isToday && (
          <span className="day-column-head__today">{t('today')}</span>
        )}
      </header>

      <span className={`day-badge kind--${kind}`}>
        <span className="kind-dot" aria-hidden="true" />
        <span className="day-badge__label">{t(`kinds.${kind}`)}</span>
      </span>

      {day ? (
        <ul className="day-column-slots">
          {toPeriods(day).map(([start, end]) => (
            <li key={start} className="day-column-slots__slot kind--work">
              {start} – {end}
            </li>
          ))}
        </ul>
      ) : (
        <p className="day-column__empty">{t('noWorkingHours')}</p>
      )}

      <footer className="day-column__footer">
        {day
          ? t('totalPlanned', {
              duration: common('duration', splitMinutes(plannedMinutes([day]))),
            })
          : '—'}
      </footer>
    </article>
  );
}
