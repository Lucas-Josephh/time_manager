import Recording from '@/components/recording/Recording';
import TimeLine from '@/components/timeline/Timeline';
import { getCurrentTimeline } from '../utils/timelineCurrent';
import './page.scss';
import { Card } from '@/components/card/Card';
import { CalendarDays, Clock, Target, TrendingUp } from 'lucide-react';
import Link from 'next/link';

export default function Home() {
  const start_day = new Date(new Date().setHours(8, 30, 0, 0));
  const lunch_day = new Date(new Date().setHours(12, 0, 0, 0));
  const back_day = new Date(new Date().setHours(13, 0, 0, 0));
  const end_day = new Date(new Date().setHours(17, 30, 0, 0));

  const timelineDate = [
    {
      formatDate: start_day,
      title: 'Clock in',
      description: 'Engineering Team · Office',
      current: getCurrentTimeline(start_day, lunch_day),
    },
    {
      formatDate: lunch_day,
      title: 'Lunch break',
      description: '45 minutes',
      current: getCurrentTimeline(lunch_day, back_day),
    },
    {
      formatDate: back_day,
      title: 'Back to work',
      description: 'Engineering Team · Office',
      current: getCurrentTimeline(back_day, end_day),
    },
    {
      formatDate: end_day,
      title: 'Expected clock out',
      description: '8h 00m target',
      current: getCurrentTimeline(end_day, start_day),
    },
  ];

  return (
    <main className="app-dashboard">
      <div className="global-head">
        <h1 className="global-head__title">Good afternoon, Yarelly</h1>
        <p className="global-head__subtitle">Monday 26 October 2026</p>
      </div>
      <div className="app-dashboard-time">
        <Recording />
        <TimeLine
          title="Today's schedule"
          subtitle="Monday 26 October"
          element={timelineDate}
        />
      </div>
      <div className="app-dashboard-card">
        <Card
          className="app-dashboard-card__info"
          title="Hours worked this week"
          footer="+5% vs last week"
          icon={Clock}
          iconColor="#1e63af"
        >
          32h 45m
        </Card>
        <Card
          className="app-dashboard-card__info"
          title="Hours worked this week"
          footer="7h 15m still to log"
          icon={Target}
          iconColor="#5a6b85"
        >
          40h 00m
        </Card>
        <Card
          className="app-dashboard-card__info"
          title="Hours worked this week"
          footer="+12% vs last week"
          icon={TrendingUp}
          iconColor="#bc6e17"
        >
          1h 20m
        </Card>
        <Card
          className="app-dashboard-card__info"
          title="Hours worked this week"
          footer="2 days used this year"
          icon={CalendarDays}
          iconColor="#1c8a67"
        >
          12 days
        </Card>
      </div>
      <div className="app-dashboard-card-activities">
        <Card
          title="Weekly activity"
          subtitle="Expected vs. worked hours"
        ></Card>
        <Card title="Recent activity" subtitle="Latest clock events"></Card>
      </div>

      <div>
        <Link href="/register">Create User</Link>
      </div>
    </main>
  );
}
