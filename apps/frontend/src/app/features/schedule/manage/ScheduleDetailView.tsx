'use client';

import { useState } from 'react';
import { Alert, Avatar, Skeleton, Table, Tag } from 'antd';
import { ArrowLeft, Pencil, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import Button from '@/components/button/Button';
import { tabs } from '@/config/navigation';
import { useApiQuery } from '@/hooks/useApiQuery';
import { fullName, scheduleApi, type UserSummary } from '@/lib/api';
import { plannedMinutes, toWeek } from '@/lib/schedule';
import { splitMinutes } from '@/lib/timesheet';
import { AssignUsersModal } from './components/AssignUsersModal/AssignUsersModal';
import { useScheduleActions } from '@/hooks/useScheduleActions';
import { PreviousVersions } from './components/PreviousVersions/PreviousVersions';
import { UserScheduleDrawer } from './components/UserScheduleDrawer/UserScheduleDrawer';
import { WeekGrid } from '../components/WeekGrid/WeekGrid';
import '../ScheduleView.scss';
import './ManageViews.scss';

/** One schedule: its week, its past versions and the employees who have it. */
export default function ScheduleDetailView({ id }: { id: string }) {
  const t = useTranslations('SchedulePage');
  const router = useRouter();
  const common = useTranslations('Common');
  const [page, setPage] = useState(1);
  const [isAssigning, setIsAssigning] = useState(false);
  const [editedUser, setEditedUser] = useState<UserSummary>();

  const {
    data: schedule,
    error,
    reload,
  } = useApiQuery(id, () => scheduleApi.get(id));
  const users = useApiQuery(`${id}:${page}`, () =>
    scheduleApi.assignedUsers(id, { page }),
  );
  const actionsFor = useScheduleActions(reload, () =>
    router.replace(tabs.scheduleManagement.href),
  );

  const back = (
    <Link href={tabs.scheduleManagement.href} className="schedule-manage__back">
      <ArrowLeft size={16} aria-hidden="true" />
      {t('detail.back')}
    </Link>
  );

  // The API answers with an empty object for an unknown schedule.
  if (!schedule?.id) {
    return (
      <main className="app-schedule schedule-manage">
        {back}
        {schedule || error ? (
          <Alert
            type="warning"
            showIcon
            title={t(error ? 'loadError' : 'detail.notFound')}
          />
        ) : (
          <Skeleton active />
        )}
      </main>
    );
  }

  const week = toWeek(schedule.weeklySchedule);

  return (
    <main className="app-schedule schedule-manage">
      {back}
      <div className="app-schedule-head">
        <div className="global-head">
          <div className="schedule-manage__name-cell">
            <h1 className="global-head__title">{schedule.name}</h1>
            {schedule.archivedAt && <Tag>{t('lifecycle.archivedBadge')}</Tag>}
          </div>
          <p className="global-head__subtitle">
            {t('detail.timezone', { timezone: schedule.timezone })} ·{' '}
            {t('totalPlanned', {
              duration: common('duration', splitMinutes(plannedMinutes(week))),
            })}
          </p>
        </div>
        <div className="schedule-manage__actions">
          <Link
            href={`${tabs.scheduleManagement.href}/${id}/edit`}
            className="button secondary"
          >
            <Pencil size={18} aria-hidden="true" />
            {t('detail.edit')}
          </Link>
          {actionsFor(schedule).map(({ key, icon, label, danger, onClick }) => (
            <Button
              key={key}
              variant="secondary"
              icon={icon}
              className={danger ? 'schedule-manage__delete' : undefined}
              onClick={onClick}
            >
              {label}
            </Button>
          ))}
          {!schedule.archivedAt && (
            <Button icon={UserPlus} onClick={() => setIsAssigning(true)}>
              {t('detail.assign')}
            </Button>
          )}
        </div>
      </div>

      <section className="card schedule-manage-card">
        <div className="schedule-manage-card__head">
          <h2>{t('editor.week')}</h2>
        </div>
        <WeekGrid week={week} />
      </section>

      <div className="schedule-manage__columns">
        <section className="card schedule-manage-card">
          <div className="schedule-manage-card__head">
            <h2>{t('versions.title')}</h2>
          </div>
          <PreviousVersions sourceId={schedule.sourceWorkScheduleId} />
        </section>

        <section className="card schedule-manage-card">
          <div className="schedule-manage-card__head">
            <h2>{t('detail.assignedUsers')}</h2>
          </div>
          <Table
            rowKey="id"
            dataSource={users.data?.items}
            loading={users.isLoading}
            locale={{
              emptyText: t(users.error ? 'loadError' : 'detail.assignedEmpty'),
            }}
            columns={[
              {
                title: t('manage.columns.name'),
                render: (_, user) => (
                  <span className="schedule-manage__person">
                    <Avatar size="small">
                      {user.firstname[0]}
                      {user.lastname[0]}
                    </Avatar>
                    {fullName(user)}
                  </span>
                ),
              },
              {
                align: 'right',
                render: (_, user) => (
                  <Button
                    variant="secondary"
                    icon={Pencil}
                    className="schedule-manage__row-action"
                    onClick={() => setEditedUser(user)}
                  >
                    {t('drawer.edit')}
                  </Button>
                ),
              },
            ]}
            scroll={{ x: 'max-content' }}
            pagination={{
              current: page,
              total: users.data?.meta.total,
              hideOnSinglePage: true,
              showSizeChanger: false,
              onChange: setPage,
            }}
          />
        </section>
      </div>

      {isAssigning && (
        <AssignUsersModal
          schedule={schedule}
          onClose={() => setIsAssigning(false)}
          onAssigned={() => {
            setIsAssigning(false);
            users.reload();
            // Once assigned, it can no longer be deleted.
            reload();
          }}
        />
      )}
      {editedUser && (
        <UserScheduleDrawer
          user={editedUser}
          schedule={schedule}
          onClose={() => setEditedUser(undefined)}
          onSaved={() => {
            setEditedUser(undefined);
            users.reload();
            // Now that a version derives from it, it can no longer be deleted.
            reload();
          }}
        />
      )}
    </main>
  );
}
