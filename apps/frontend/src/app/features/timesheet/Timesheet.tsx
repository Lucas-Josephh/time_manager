'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Card } from '@/components/card/Card';
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { clockApi, userApi, type ClockDay } from '@/lib/api';
import {
  formatDay,
  formatTime,
  formatWeek,
  shiftWeeks,
  splitMinutes,
  toIsoDate,
  workingWeek,
} from '@/lib/timesheet';
import { authClient } from '@/lib/auth-client';
import './Timesheet.scss';

const COLUMNS = [
  'date',
  'clockIn',
  'lunchStart',
  'lunchEnd',
  'clockOut',
  'worked',
  'status',
] as const;

function DailyEntries({ days }: { days: ClockDay[] }) {
  const t = useTranslations('TimesheetPage');
  const common = useTranslations('Common');
  const locale = useLocale();
  const today = toIsoDate(new Date());
  const time = (iso: string | null) => (iso ? formatTime(iso, locale) : '—');

  return (
    <Card
      className="timesheet-entries"
      title={t('entries.title')}
      subtitle={t('entries.subtitle')}
      type="table"
    >
      <table className="timesheet-table">
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <th key={column}>{t(`columns.${column}`)}</th>
            ))}
            <th aria-hidden="true" />
          </tr>
        </thead>
        <tbody>
          {days.map((day) => {
            const { weekday, date } = formatDay(day.date, locale);

            return (
              <tr
                key={day.date}
                className={
                  day.date === today ? 'timesheet-table__row--today' : undefined
                }
              >
                <td>
                  <div className="timesheet-table__weekday">{weekday}</div>
                  <div className="timesheet-table__date">{date}</div>
                </td>
                <td className="timesheet-table__strong">{time(day.clockIn)}</td>
                <td>{time(day.lunchStart)}</td>
                <td>{time(day.lunchEnd)}</td>
                <td>{time(day.clockOut)}</td>
                <td className="timesheet-table__strong">
                  {day.workedMinutes > 0
                    ? common('duration', splitMinutes(day.workedMinutes))
                    : '—'}
                </td>
                <td>
                  {day.status && (
                    <span
                      className={`timesheet-status timesheet-status--${day.status}`}
                    >
                      {t(`status.${day.status}`)}
                    </span>
                  )}
                </td>
                <td className="timesheet-table__chevron">
                  <ChevronRight size={16} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}

function WeekNavigator({
  label,
  canGoNext,
  onPrevious,
  onNext,
}: {
  label: string;
  canGoNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
}) {
  const t = useTranslations('TimesheetPage');

  return (
    <div className="timesheet-week">
      <button
        type="button"
        className="timesheet-week__button"
        aria-label={t('previousWeek')}
        onClick={onPrevious}
      >
        <ChevronLeft size={16} />
      </button>
      <span className="timesheet-week__label">{label}</span>
      <button
        type="button"
        className="timesheet-week__button"
        aria-label={t('nextWeek')}
        disabled={!canGoNext}
        onClick={onNext}
      >
        <ChevronRight size={16} />
      </button>
    </div>
  );
}

export default function TimeSheetFeature() {
  const t = useTranslations('TimesheetPage');
  const locale = useLocale();
  const userId = authClient.useSession().data?.user.id;
  const [loaded, setLoaded] = useState<{
    weekOffset: number;
    days: ClockDay[];
  }>();
  // 0 is the current week, -1 the previous one, and so on.
  const [weekOffset, setWeekOffset] = useState(0);

  const [user, setUser] = useState({ firstName: '', lastName: '', job: '' });

  useEffect(() => {
    if (!userId) return;

    userApi.getUser(userId).then((result) =>
      setUser({
        firstName: result.firstname,
        lastName: result.lastname,
        job: result.job ?? '—',
      }),
    );
  }, [userId]);

  useEffect(() => {
    let isCancelled = false;
    const { from, to } = workingWeek(shiftWeeks(weekOffset));

    clockApi
      .summary(from, to)
      .then(({ days }) => {
        if (!isCancelled) setLoaded({ weekOffset, days });
      })
      .catch((error) => console.warn('Unable to load the summary', error));

    return () => {
      isCancelled = true;
    };
  }, [weekOffset]);

  // Never show the days of another week while this one is loading.
  const days = loaded?.weekOffset === weekOffset ? loaded.days : [];

  return (
    <main className="app-dashboard">
      <div className="global-head">
        <h1 className="global-head__title">{t('title')}</h1>
        <div className="timesheet-head">
          <p className="global-head__subtitle">
            {user.firstName} {user.lastName} · {user.job} · {t('workingWeek')}
          </p>
          <WeekNavigator
            label={formatWeek(shiftWeeks(weekOffset), locale)}
            canGoNext={weekOffset < 0}
            onPrevious={() => setWeekOffset((offset) => offset - 1)}
            onNext={() => setWeekOffset((offset) => Math.min(0, offset + 1))}
          />
        </div>
      </div>
      <DailyEntries days={days} />
    </main>
  );
}
