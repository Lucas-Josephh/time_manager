'use client';

import Recording from '@/components/recording/Recording';
import TimeLine from '@/components/timeline/Timeline';
import { getCurrentTimeline } from '../utils/timelineCurrent';
import { Card } from '@/components/card/Card';
import { CalendarDays, Clock, Target, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { DAYS_OF_WEEK, ScheduleApi } from '@/lib/api/schedule';
import { authClient } from '@/lib/auth-client';
import { formatFullDate, splitMinutes } from '@/lib/timesheet';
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
  const [schedule, setSchedule] = useState({
    started: toDate('08:30'),
    lunch: toDate('12:00'),
    back: toDate('13:00'),
    end: toDate('17:30'),
  });
  const {
    started: start_day,
    lunch: lunch_day,
    back: back_day,
    end: end_day,
  } = schedule;

  const timelineDate = [
    {
      formatDate: start_day,
      title: t('schedule.clockIn'),
      description: t('schedule.team'),
      current: getCurrentTimeline(start_day, lunch_day),
    },
    {
      formatDate: lunch_day,
      title: t('schedule.lunch'),
      description: t('schedule.lunchDuration', { minutes: 45 }),
      current: getCurrentTimeline(lunch_day, back_day),
    },
    {
      formatDate: back_day,
      title: t('schedule.backToWork'),
      description: t('schedule.team'),
      current: getCurrentTimeline(back_day, end_day),
    },
    {
      formatDate: end_day,
      title: t('schedule.clockOut'),
      description: t('schedule.target', { duration: duration(480) }),
      current: getCurrentTimeline(end_day, start_day),
    },
  ];

  useEffect(() => {
    if (!userId) return;
    const fetch = async () => {
      const index = (new Date().getDay() + 6) % 7;
      const day = DAYS_OF_WEEK[index];
      const { assignment } = await ScheduleApi.get(userId);
      const today = assignment?.workSchedule.weeklySchedule[day][0];
      if (!today) return;
      setSchedule((previous) => ({
        started: toDate(today.startTime),
        lunch: today.lunchTime ? toDate(today.lunchTime) : previous.lunch,
        back: today.backToWorkTime
          ? toDate(today.backToWorkTime)
          : previous.back,
        end: toDate(today.endTime),
      }));
    };

    fetch();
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
        <Recording />
        <TimeLine
          title={t('schedule.title')}
          subtitle={today}
          element={timelineDate}
        />
      </div>
      <div className="app-dashboard-card">
        <Card
          className="app-dashboard-card__info"
          title={t('cards.hoursWorked')}
          footer={t('cards.vsLastWeek', { change: '+5%' })}
          icon={Clock}
          iconColor="#1e63af"
        >
          {duration(1965)}
        </Card>
        <Card
          className="app-dashboard-card__info"
          title={t('cards.hoursWorked')}
          footer={t('cards.stillToLog', { duration: duration(435) })}
          icon={Target}
          iconColor="#5a6b85"
        >
          {duration(2400)}
        </Card>
        <Card
          className="app-dashboard-card__info"
          title={t('cards.hoursWorked')}
          footer={t('cards.vsLastWeek', { change: '+12%' })}
          icon={TrendingUp}
          iconColor="#bc6e17"
        >
          {duration(80)}
        </Card>
        <Card
          className="app-dashboard-card__info"
          title={t('cards.hoursWorked')}
          footer={t('cards.daysUsed', { count: 2 })}
          icon={CalendarDays}
          iconColor="#1c8a67"
        >
          {t('cards.days', { count: 12 })}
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
