import {
  ArrowDownRight,
  ArrowUpRight,
  Clock,
  Minus,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Card } from '@/components/card/Card';
import type { ClockDay } from '@/lib/api';
import { splitMinutes, toIsoDate } from '@/lib/timesheet';
import { currentWeek, summarizeWeek } from '@/lib/week-stats';
import './WeekFigures.scss';

/**
 * Hours worked, overtime and hours expected of a week.
 * @param days the week before then the week itself, undefined while loading.
 */
export function WeekFigures({ days }: { days?: ClockDay[] }) {
  const t = useTranslations('TimesheetPage.figures');
  const common = useTranslations('Common');
  const locale = useLocale();
  const week = days && summarizeWeek(days, toIsoDate(new Date()));

  const duration = (minutes: number) =>
    common('duration', splitMinutes(minutes));
  const figure = (minutes?: number) =>
    minutes === undefined ? '—' : duration(minutes);

  const comparison = (change: number | null) =>
    change === null
      ? t('nothingToCompare')
      : t('vsPreviousWeek', {
          change: change.toLocaleString(locale, {
            style: 'percent',
            signDisplay: 'exceptZero',
            maximumFractionDigits: 0,
          }),
        });

  const expected = () => {
    const planned = currentWeek(days ?? [])
      .map(({ plannedMinutes }) => plannedMinutes)
      .filter((minutes) => minutes > 0);
    const count = t('workingDays', { count: planned.length });
    // Only when every day is the same: an average would match none of them.
    return new Set(planned).size === 1
      ? `${count} · ${duration(planned[0])}`
      : count;
  };

  return (
    <section className="week-figures">
      <Card
        type="statistics"
        title={t('worked')}
        icon={Clock}
        iconColor="#1e63af"
      >
        {figure(week?.workedMinutes)}
        {week && (
          <Detail change={week.workedChange}>
            {comparison(week.workedChange)}
          </Detail>
        )}
      </Card>
      <Card
        type="statistics"
        title={t('overtime')}
        icon={TrendingUp}
        iconColor="#bc6e17"
      >
        {figure(week?.overtimeMinutes)}
        {week && <Detail>{comparison(week.overtimeChange)}</Detail>}
      </Card>
      <Card
        type="statistics"
        title={t('expected')}
        icon={Target}
        iconColor="#1e8a64"
      >
        {figure(week?.plannedMinutes)}
        {week && <Detail>{expected()}</Detail>}
      </Card>
    </section>
  );
}

/** Line under a figure, with an arrow when it went up or down. */
function Detail({
  change,
  children,
}: {
  change?: number | null;
  children: ReactNode;
}) {
  let trend = 'flat';
  if (change) trend = change > 0 ? 'up' : 'down';
  const Icon = { up: ArrowUpRight, down: ArrowDownRight, flat: Minus }[trend]!;

  return (
    <p className={`week-figures__detail week-figures__detail--${trend}`}>
      <Icon size={14} aria-hidden="true" />
      {children}
    </p>
  );
}
