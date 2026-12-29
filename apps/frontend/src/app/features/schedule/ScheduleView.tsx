'use client';

import { useState } from 'react';
import { Alert, Pagination, Skeleton } from 'antd';
import { useTranslations } from 'next-intl';
import { useApiQuery } from '@/hooks/useApiQuery';
import { scheduleApi, type ScheduleAssignment } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { AssignmentCard } from './components/AssignmentCard/AssignmentCard';
import './ScheduleView.scss';

/** The signed-in user's schedules: current, upcoming and past. */
export default function ScheduleView() {
  const t = useTranslations('SchedulePage');
  const navigation = useTranslations('Navigation');
  const user = authClient.useSession().data?.user;
  const [page, setPage] = useState(1);
  const now = useApiQuery(user?.id ?? null, () =>
    scheduleApi.forUser(user!.id),
  );
  const history = useApiQuery(user ? `${user.id}:${page}` : null, () =>
    scheduleApi.history(user!.id, { page }),
  );

  const current = now.data?.assignment;
  const assignments = history.data?.items ?? [];
  const isUpcoming = ({ effectiveFrom }: ScheduleAssignment) =>
    new Date(effectiveFrom) > new Date();
  const sections = {
    current: current ? [current] : [],
    upcoming: assignments.filter(isUpcoming).reverse(),
    past: assignments.filter(
      (item) => !isUpcoming(item) && item.id !== current?.id,
    ),
  };

  /** Latest start first: each one ends when the previous item starts. */
  const endOf = (assignment: ScheduleAssignment) =>
    assignments[assignments.findIndex(({ id }) => id === assignment.id) - 1]
      ?.effectiveFrom;

  let content;
  if (now.error || history.error) {
    content = <Alert type="error" showIcon title={t('loadError')} />;
  } else if (!now.data || !history.data) {
    content = <Skeleton active />;
  } else if (assignments.length === 0) {
    content = <p className="card my-schedules__empty">{t('mine.empty')}</p>;
  } else {
    content = (['current', 'upcoming', 'past'] as const).map((status) => {
      const items = sections[status];
      if (items.length === 0 && status !== 'current') return null;
      return (
        <section key={status} className="my-schedules__section">
          <h2 className="my-schedules__title">
            {t(`mine.${status}`)}
            {/* A page only knows its own part of a longer list. */}
            {status !== 'current' && history.data?.meta.totalPages === 1 && (
              <span className="my-schedules__count">{items.length}</span>
            )}
          </h2>
          {items.map((assignment) => (
            <AssignmentCard
              key={assignment.id}
              assignment={assignment}
              status={status}
              endsAt={endOf(assignment)}
            />
          ))}
          {items.length === 0 && (
            <p className="my-schedules__none">{t('mine.noCurrent')}</p>
          )}
        </section>
      );
    });
  }

  return (
    <main className="app-schedule my-schedules">
      <div className="global-head">
        <h1 className="global-head__title">{navigation('schedule')}</h1>
        <p className="global-head__subtitle">
          {user?.firstname} {user?.lastname}
        </p>
      </div>
      {content}
      <Pagination
        align="end"
        hideOnSinglePage
        showSizeChanger={false}
        current={page}
        total={history.data?.meta.total}
        onChange={setPage}
      />
    </main>
  );
}
