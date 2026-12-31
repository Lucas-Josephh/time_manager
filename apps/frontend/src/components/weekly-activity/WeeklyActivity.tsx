import { useLocale, useTranslations } from 'next-intl';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ClockDay } from '@/lib/api';
import { formatDay, splitMinutes } from '@/lib/timesheet';
import { Card } from '../card/Card';
import './WeeklyActivity.scss';

const SERIES = [
  { key: 'planned', color: 'var(--color-planned)' },
  { key: 'worked', color: 'var(--color-primary)' },
] as const;

const TICK = { fill: 'var(--color-ink-faint)', fontSize: 12 };

/** Hours planned and worked each day of a week; `days` is undefined while loading. */
export default function WeeklyActivity({ days }: { days?: ClockDay[] }) {
  const t = useTranslations('DashboardPage.weeklyActivity');
  const locale = useLocale();
  // In hours, so that the axis has round values.
  const data = days?.map((day) => ({
    ...day,
    label: formatDay(day.date, locale).weekday,
    planned: day.plannedMinutes / 60,
    worked: day.workedMinutes / 60,
  }));

  return (
    <Card
      title={t('title')}
      subtitle={t('subtitle')}
      type="table"
      element={
        <div className="weekly-activity__legend">
          {SERIES.map(({ key, color }) => (
            <span key={key} className="weekly-activity__series">
              <span style={{ backgroundColor: color }} />
              {t(key)}
            </span>
          ))}
        </div>
      }
    >
      <div className="weekly-activity__chart">
        {data && (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              barGap={4}
              margin={{ top: 4, right: 8, left: -8, bottom: 0 }}
            >
              <CartesianGrid vertical={false} stroke="#eef2f7" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ ...TICK, fontWeight: 500 }}
                dy={8}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={TICK}
                tickFormatter={(hours) => `${hours} h`}
                allowDecimals={false}
                width={48}
              />
              <Tooltip
                content={<ActivityTooltip />}
                cursor={{
                  stroke: 'none',
                  fill: 'color-mix(in srgb, var(--color-primary) 5%, transparent)',
                }}
              />
              {SERIES.map(({ key, color }) => (
                <Bar
                  key={key}
                  dataKey={key}
                  name={t(key)}
                  fill={color}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={22}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  );
}

/** Recharts gives `active` and `payload`: the day under the pointer. */
export function ActivityTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: readonly { payload?: ClockDay }[];
}) {
  const t = useTranslations('DashboardPage.weeklyActivity');
  const common = useTranslations('Common');
  const locale = useLocale();
  const day = payload?.[0]?.payload;
  if (!active || !day) return null;

  const { weekday, date } = formatDay(day.date, locale);
  return (
    <div className="weekly-activity__tooltip">
      <p>
        {weekday} {date}
      </p>
      {SERIES.map(({ key, color }) => (
        <div key={key} className="weekly-activity__series">
          <span style={{ backgroundColor: color }} />
          {t(key)}
          <strong>
            {common('duration', splitMinutes(day[`${key}Minutes`]))}
          </strong>
        </div>
      ))}
    </div>
  );
}
