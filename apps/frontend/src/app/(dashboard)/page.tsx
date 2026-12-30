'use client';

import Recording from '@/components/recording/Recording';
import TimeLine from '@/components/timeline/Timeline';
import { getCurrentTimeline } from '../utils/timelineCurrent';
import { Card } from '@/components/card/Card';
import { Clock, Target, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { clockApi, type ClockDay } from '@/lib/api';
import {
  DAYS_OF_WEEK,
  scheduleApi,
  type ScheduleDay,
} from '@/lib/api/schedule';
import { authClient } from '@/lib/auth-client';
import {
  formatFullDate,
  lastTwoWeeks,
  splitMinutes,
  toIsoDate,
} from '@/lib/timesheet';
import { summarizeWeek } from '@/lib/week-stats';
import './page.scss';

const toDate = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(new Date().setHours(hours, minutes, 0, 0));
};

export default function Home() {
  const t = useTranslations('DashboardPage');
  const common = useTranslations('Common');
  const locale = useLocale();
  const user = authClient.useSession().data?.user;
  const userId = user?.id;
  const today = formatFullDate(new Date(), locale);
  const duration = (minutes: number) =>
    common('duration', splitMinutes(minutes));
  // Undefined while loading, null on a day off or without a schedule.
  const [plannedDay, setPlannedDay] = useState<ScheduleDay | null>();
  const [days, setDays] = useState<ClockDay[] | null>(null);

  const isoToday = toIsoDate(new Date());
  const week = days && summarizeWeek(days, isoToday);
  const plannedToday = days?.find(({ date }) => date === isoToday);
  /** A duration of the week, or a dash until it is known. */
  const figure = (minutes?: number) =>
    minutes === undefined ? '—' : duration(minutes);

  const timelineDate = plannedDay ? toTimeline(plannedDay) : [];

  function toTimeline(day: ScheduleDay) {
    const start = toDate(day.startTime);
    const end = toDate(day.endTime);
    const lunch = day.lunchTime ? toDate(day.lunchTime) : null;
    const back = day.backToWorkTime ? toDate(day.backToWorkTime) : null;

    return [
      {
        formatDate: start,
        title: t('schedule.clockIn'),
        description: t('schedule.team'),
        current: getCurrentTimeline(start, lunch ?? end),
      },
      ...(lunch && back
        ? [
            {
              formatDate: lunch,
              title: t('schedule.lunch'),
              description: t('schedule.lunchDuration', {
                minutes: (back.getTime() - lunch.getTime()) / 60_000,
              }),
              current: getCurrentTimeline(lunch, back),
            },
            {
              formatDate: back,
              title: t('schedule.backToWork'),
              description: t('schedule.team'),
              current: getCurrentTimeline(back, end),
            },
          ]
        : []),
      {
        formatDate: end,
        title: t('schedule.clockOut'),
        description: t('schedule.target', {
          duration: figure(plannedToday?.plannedMinutes),
        }),
        current: false,
      },
    ];
  }

  /** Footer of a figure compared with last week. */
  const comparison = (change?: number | null) => {
    if (change === undefined) return undefined;
    if (change === null) return t('cards.nothingToCompare');
    return t('cards.vsLastWeek', {
      change: change.toLocaleString(locale, {
        style: 'percent',
        signDisplay: 'exceptZero',
      }),
    });
  };

  const remaining = () => {
    if (!week) return undefined;
    if (week.plannedMinutes === 0) return t('cards.noSchedule');
    return week.remainingMinutes > 0
      ? t('cards.stillToLog', { duration: duration(week.remainingMinutes) })
      : t('cards.targetReached');
  };

  const loadWeeks = useCallback(() => {
    const { from, to } = lastTwoWeeks(new Date());
    clockApi
      .summary(from, to)
      .then((summary) => setDays(summary.days))
      .catch((error) =>
        console.warn('Unable to load the figures of the week', error),
      );
  }, []);

  useEffect(() => loadWeeks(), [loadWeeks]);

  useEffect(() => {
    if (!userId) return;
    const weekday = DAYS_OF_WEEK[(new Date().getDay() + 6) % 7];
    scheduleApi
      .forUser(userId)
      .then(({ assignment }) =>
        setPlannedDay(
          assignment?.workSchedule.weeklySchedule[weekday][0] ?? null,
        ),
      )
      .catch((error) => console.warn('Unable to load the schedule', error));
  }, [userId]);

  return (
    <main className="app-dashboard">
      <div className="global-head">
        <h1 className="global-head__title">
          {t('greeting', { firstName: user?.firstname ?? '' })}
        </h1>
        <p className="global-head__subtitle">{today}</p>
      </div>
      <div className="app-dashboard-time">
        <Recording onClockOut={loadWeeks} />
        <TimeLine
          title={t('schedule.title')}
          subtitle={today}
          element={timelineDate}
          emptyText={plannedDay === null ? t('schedule.empty') : undefined}
        />
      </div>
      <div className="app-dashboard-card">
        <Card
          className="app-dashboard-card__info"
          title={t('cards.hoursWorked')}
          footer={comparison(week?.workedChange)}
          icon={Clock}
          iconColor="#1e63af"
        >
          {figure(week?.workedMinutes)}
        </Card>
        <Card
          className="app-dashboard-card__info"
          title={t('cards.hoursExpected')}
          footer={remaining()}
          icon={Target}
          iconColor="#5a6b85"
        >
          {figure(week?.plannedMinutes)}
        </Card>
        <Card
          className="app-dashboard-card__info"
          title={t('cards.overtime')}
          footer={comparison(week?.overtimeChange)}
          icon={TrendingUp}
          iconColor="#bc6e17"
        >
          {figure(week?.overtimeMinutes)}
        </Card>
      </div>
      <div className="app-dashboard-card-activities">
        <Card
          title={t('weeklyActivity.title')}
          subtitle={t('weeklyActivity.subtitle')}
        ></Card>
        <Card
          title={t('recentActivity.title')}
          subtitle={t('recentActivity.subtitle')}
        ></Card>
      </div>

      <div>
        <Link href="/register">{t('createUser')}</Link>
      </div>
    </main>
  );
}
