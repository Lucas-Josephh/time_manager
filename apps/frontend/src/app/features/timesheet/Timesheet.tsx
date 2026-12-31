'use client';

import { ChevronRight } from 'lucide-react';
import { Card } from '@/components/card/Card';
import PageHeader from '@/components/pageHeader/PageHeader';
import WeekNavigator from '@/components/week-navigator/WeekNavigator';
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { clockApi, userApi, type ClockDay } from '@/lib/api';
import {
  formatDay,
  formatTime,
  formatWeek,
  lastTwoWeeks,
  shiftWeeks,
  splitMinutes,
  toIsoDate,
} from '@/lib/timesheet';
import { authClient } from '@/lib/auth-client';
import { currentWeek } from '@/lib/week-stats';
import { WeekFigures } from './components/WeekFigures/WeekFigures';
import './Timesheet.scss';

const WORKING_DAYS = 5;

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
    // The week before is needed to compare the figures.
    const { from, to } = lastTwoWeeks(shiftWeeks(weekOffset));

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
  const days = loaded?.weekOffset === weekOffset ? loaded.days : undefined;
  // Monday to Friday, and the weekend when it was worked.
  const entries = currentWeek(days ?? []).filter(
    ({ clockIn }, index) => index < WORKING_DAYS || clockIn,
  );

  return (
    <main className="app-dashboard">
      <PageHeader
        title={t('title')}
        subtitle={`${user.firstName} ${user.lastName} · ${user.job} · ${t('workingWeek')}`}
        actions={
          <WeekNavigator
            label={formatWeek(shiftWeeks(weekOffset), locale)}
            canGoNext={weekOffset < 0}
            onPrevious={() => setWeekOffset((offset) => offset - 1)}
            onNext={() => setWeekOffset((offset) => Math.min(0, offset + 1))}
          />
        }
      />
      <WeekFigures days={days} />
      <DailyEntries days={entries} />
    </main>
  );
}
