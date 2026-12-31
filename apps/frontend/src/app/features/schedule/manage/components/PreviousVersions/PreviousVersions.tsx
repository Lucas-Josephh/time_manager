import { Alert, Skeleton, Tag } from 'antd';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { tabs } from '@/config/navigation';
import { useApiQuery } from '@/hooks/useApiQuery';
import { scheduleApi, type Schedule } from '@/lib/api';
import { plannedMinutes, toWeek } from '@/lib/schedule';
import { splitMinutes } from '@/lib/timesheet';
import './PreviousVersions.scss';

/** Each version only knows the one it comes from: go back up to the first. */
async function loadVersions(sourceId: string): Promise<Schedule[]> {
  const versions: Schedule[] = [];
  let id: string | null = sourceId;
  while (id) {
    const version: Schedule = await scheduleApi.get(id);
    versions.push(version);
    id = version.sourceWorkScheduleId;
  }
  return versions;
}

/** The schedules this one was derived from, latest first. */
export function PreviousVersions({ sourceId }: { sourceId: string | null }) {
  const t = useTranslations('SchedulePage');
  const common = useTranslations('Common');
  const locale = useLocale();
  const { data, error, isLoading } = useApiQuery(sourceId, () =>
    loadVersions(sourceId!),
  );

  if (!sourceId)
    return <p className="previous-versions__empty">{t('versions.empty')}</p>;
  if (isLoading) return <Skeleton active />;
  if (error) return <Alert type="error" showIcon title={t('loadError')} />;

  return (
    <ol className="previous-versions">
      {data?.map(({ id, name, createdAt, archivedAt, weeklySchedule }) => (
        <li key={id} className="previous-versions__item">
          <div>
            <Link
              href={`${tabs.scheduleManagement.href}/${id}`}
              className="previous-versions__name"
            >
              {name}
            </Link>
            <p className="previous-versions__details">
              {t('versions.createdOn', {
                date: new Date(createdAt).toLocaleDateString(locale, {
                  dateStyle: 'long',
                }),
              })}
              {' · '}
              {t('mine.perWeek', {
                duration: common(
                  'duration',
                  splitMinutes(plannedMinutes(toWeek(weeklySchedule))),
                ),
              })}
            </p>
          </div>
          {archivedAt && <Tag>{t('lifecycle.archivedBadge')}</Tag>}
        </li>
      ))}
    </ol>
  );
}
