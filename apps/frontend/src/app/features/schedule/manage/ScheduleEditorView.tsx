'use client';

import { useState } from 'react';
import { Alert, Skeleton } from 'antd';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { tabs } from '@/config/navigation';
import { useApiQuery } from '@/hooks/useApiQuery';
import { scheduleApi, type Schedule, type ScheduleInput } from '@/lib/api';
import { ApplyVersionModal } from './components/ApplyVersionModal/ApplyVersionModal';
import { ScheduleEditor } from './components/ScheduleEditor/ScheduleEditor';
import { useScheduleNotify } from '@/hooks/useScheduleNotify';
import '../ScheduleView.scss';
import './ManageViews.scss';

/** Create a schedule, or a new version of schedule `id`. */
export default function ScheduleEditorView({ id }: { id?: string }) {
  const t = useTranslations('SchedulePage');
  const router = useRouter();
  const notify = useScheduleNotify();
  const { data: source, isLoading } = useApiQuery(id ?? null, () =>
    scheduleApi.get(id!),
  );
  /** The new version, while choosing who moves to it. */
  const [saved, setSaved] = useState<Schedule>();

  const hrefOf = (scheduleId?: string) =>
    [tabs.scheduleManagement.href, scheduleId].filter(Boolean).join('/');
  const open = (scheduleId?: string) => router.push(hrefOf(scheduleId));

  const handleSubmit = async (input: ScheduleInput) => {
    const version = await (id
      ? scheduleApi.update(id, input)
      : scheduleApi.create(input));
    notify.success(t(id ? 'editor.saved' : 'editor.created'), version.name);
    const users = id
      ? await scheduleApi.assignedUsers(id).catch(() => null)
      : null;
    if (users?.items.length) setSaved(version);
    else open(version.id);
  };

  return (
    <main className="app-schedule schedule-manage">
      <Link href={hrefOf(id)} className="schedule-manage__back">
        <ArrowLeft size={16} aria-hidden="true" />
        {t('detail.back')}
      </Link>
      <div className="global-head">
        <h1 className="global-head__title">
          {id
            ? t('editor.editTitle', { name: source?.name ?? '…' })
            : t('editor.newTitle')}
        </h1>
        {id && (
          <p className="global-head__subtitle">{t('editor.versionNotice')}</p>
        )}
      </div>
      {id && isLoading ? (
        <Skeleton active />
      ) : id && !source?.id ? (
        // The API answers with an empty object for an unknown schedule.
        <Alert type="warning" showIcon title={t('detail.notFound')} />
      ) : (
        <ScheduleEditor
          initial={
            source && {
              name: source.name,
              timezone: source.timezone,
              weeklySchedule: source.weeklySchedule,
            }
          }
          submitLabel={t(id ? 'editor.save' : 'editor.create')}
          onCancel={() => open(id)}
          onSubmit={handleSubmit}
        />
      )}
      {source && saved && (
        <ApplyVersionModal
          previous={source}
          version={saved}
          onDone={() => open(saved.id)}
        />
      )}
    </main>
  );
}
