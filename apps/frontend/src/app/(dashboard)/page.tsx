'use client';

import Recording from '@/components/recording/Recording';
import PageHeader from '@/components/pageHeader/PageHeader';
import RecentActivity from '@/components/recent-activity/RecentActivity';
import TimeLine from '@/components/timeline/Timeline';
import WeeklyActivity from '@/components/weekly-activity/WeeklyActivity';
import { getCurrentTimeline } from '../utils/timelineCurrent';
import { Card } from '@/components/card/Card';
import { Clock, Target, TrendingUp } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { clockApi, type ClockDay } from '@/lib/api';
import {
  DAYS_OF_WEEK,
  scheduleApi,
  type ScheduleDay,
} from '@/lib/api/schedule';
import { useApiQuery } from '@/hooks/useApiQuery';
import { authClient } from '@/lib/auth-client';
import { toClockEvents } from '@/lib/clock-events';
import {
  formatFullDate,
  lastTwoWeeks,
  splitMinutes,
  toIsoDate,
} from '@/lib/timesheet';
import { currentWeek, summarizeWeek } from '@/lib/week-stats';
import './page.scss';

/** Clock-ins and clock-outs shown in the recent activity. */
const RECENT_EVENTS = 6;

const PAUSE_TITLES = { LUNCH: 'lunch', BREAK: 'break' } as const;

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
  // Undefined while loading, empty on a day off or without a schedule.
  const [plannedDay, setPlannedDay] = useState<ScheduleDay>();
  const [days, setDays] = useState<ClockDay[] | null>(null);

  // Each session gives at least one event.
  const sessions = useApiQuery(userId ?? null, () =>
    clockApi.sessions({ limit: RECENT_EVENTS }),
  );
  const recentEvents =
    sessions.data &&
    toClockEvents(sessions.data.items, days ?? []).slice(0, RECENT_EVENTS);

  const isoToday = toIsoDate(new Date());
  const week = days && summarizeWeek(days, isoToday);
  const plannedToday = days?.find(({ date }) => date === isoToday);
  /** A duration of the week, or a dash until it is known. */
  const figure = (minutes?: number) =>
    minutes === undefined ? '—' : duration(minutes);

  const timelineDate = plannedDay?.length ? toTimeline(plannedDay) : [];

  function toTimeline(day: ScheduleDay) {
    const end = toDate(day[day.length - 1].endTime);

    return [
      ...day.map(({ type, startTime, endTime }, index) => {
        const from = toDate(startTime);
        const to = toDate(endTime);
        const workTitle = index === 0 ? 'clockIn' : 'backToWork';
        return {
          formatDate: from,
          title: t(
            `schedule.${type === 'WORK' ? workTitle : PAUSE_TITLES[type]}`,
          ),
          description:
            type === 'WORK'
              ? t('schedule.team')
              : t('schedule.lunchDuration', {
                  minutes: (to.getTime() - from.getTime()) / 60_000,
                }),
          current: getCurrentTimeline(from, to),
        };
      }),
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
        setPlannedDay(assignment?.workSchedule.weeklySchedule[weekday] ?? []),
      )
      .catch((error) => console.warn('Unable to load the schedule', error));
  }, [userId]);

  return (
    <div className="app-dashboard">
      <PageHeader
        title={t('greeting', { firstName: user?.firstname ?? '' })}
        subtitle={today}
      />
      <div className="app-dashboard-time">
        <Recording
          onClock={() => {
            loadWeeks();
            sessions.reload();
          }}
        />
        <TimeLine
          title={t('schedule.title')}
          subtitle={today}
          element={timelineDate}
          emptyText={plannedDay?.length === 0 ? t('schedule.empty') : undefined}
        />
      </div>
      <div className="app-dashboard-card">
        <Card
          type="statistics"
          title={t('cards.hoursWorked')}
          footer={comparison(week?.workedChange)}
          icon={Clock}
          iconColor="#1e63af"
        >
          {figure(week?.workedMinutes)}
        </Card>
        <Card
          type="statistics"
          title={t('cards.hoursExpected')}
          footer={remaining()}
          icon={Target}
          iconColor="#5a6b85"
        >
          {figure(week?.plannedMinutes)}
        </Card>
        <Card
          type="statistics"
          title={t('cards.overtime')}
          footer={comparison(week?.overtimeChange)}
          icon={TrendingUp}
          iconColor="#bc6e17"
        >
          {figure(week?.overtimeMinutes)}
        </Card>
      </div>
      <div className="app-dashboard-card-activities">
        <WeeklyActivity days={days ? currentWeek(days) : undefined} />
        <RecentActivity
          events={recentEvents}
          hasError={Boolean(sessions.error)}
        />
      </div>
    </div>
  );
}
