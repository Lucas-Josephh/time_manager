import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { tabs } from '@/config/navigation';
import type { ClockEvent } from '@/lib/clock-events';
import { formatRecentDay, formatTime } from '@/lib/timesheet';
import { Card } from '../card/Card';
import './RecentActivity.scss';

/** The latest clock-ins and clock-outs; `events` is undefined while loading. */
export default function RecentActivity({
  events,
  hasError = false,
}: {
  events?: ClockEvent[];
  hasError?: boolean;
}) {
  const t = useTranslations('DashboardPage.recentActivity');
  const locale = useLocale();

  return (
    <Card
      title={t('title')}
      subtitle={t('subtitle')}
      type="table"
      element={
        <Link href={tabs.timesheet.href} className="recent-activity__all">
          {t('viewAll')}
        </Link>
      }
    >
      {hasError && <p>{t('error')}</p>}
      {!hasError && events?.length === 0 && <p>{t('empty')}</p>}
      {!hasError && (
        <ul className="recent-activity">
          {events?.map(({ type, at, isLunch }) => (
            <li
              key={`${type}-${at}`}
              className={`recent-activity__event recent-activity__event--${type}${isLunch ? ' recent-activity__event--lunch' : ''}`}
            >
              <div>
                <h4>{t(type)}</h4>
                {isLunch && <p>{t(`lunch.${type}`)}</p>}
              </div>
              <div className="recent-activity__when">
                <time dateTime={at}>{formatTime(at, locale)}</time>
                <p>{formatRecentDay(at, new Date(), locale)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
