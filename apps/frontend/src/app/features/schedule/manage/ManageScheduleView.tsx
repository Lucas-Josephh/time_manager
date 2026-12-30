'use client';

import { useState } from 'react';
import {
  Dropdown,
  Input,
  Segmented,
  Table,
  Tag,
  type TableColumnsType,
} from 'antd';
import { Ellipsis, Pencil, Plus } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import Button from '@/components/button/Button';
import { tabs } from '@/config/navigation';
import { useApiQuery } from '@/hooks/useApiQuery';
import {
  fullName,
  scheduleApi,
  type Schedule,
  type ScheduleStatus,
} from '@/lib/api';
import { useScheduleActions } from '@/hooks/useScheduleActions';
import { plannedMinutes, toWeek, workedDays } from '@/lib/schedule';
import { splitMinutes } from '@/lib/timesheet';
import '../ScheduleView.scss';
import './ManageViews.scss';

/** List of schedules, for admins and managers. */
export default function ManageScheduleView() {
  const t = useTranslations('SchedulePage');
  const common = useTranslations('Common');
  const [query, setQuery] = useState({
    status: 'active' as ScheduleStatus,
    name: undefined as string | undefined,
    page: 1,
  });
  const { data, error, isLoading, reload } = useApiQuery(
    JSON.stringify(query),
    () => scheduleApi.list(query),
  );

  const actionsFor = useScheduleActions(() => {
    // The schedule left this tab: go back a page if it was the last one.
    if (data?.items.length === 1 && query.page > 1)
      setQuery({ ...query, page: query.page - 1 });
    else reload();
  });

  const columns: TableColumnsType<Schedule> = [
    {
      title: t('manage.columns.name'),
      render: (_, { id, name, sourceWorkScheduleId }) => (
        <span className="schedule-manage__name-cell">
          <Link href={`${tabs.scheduleManagement.href}/${id}`}>{name}</Link>
          {sourceWorkScheduleId && (
            <Tag color="blue">{t('manage.derived')}</Tag>
          )}
        </span>
      ),
    },
    {
      title: t('manage.columns.week'),
      render: (_, { weeklySchedule }) => {
        const week = toWeek(weeklySchedule);
        return t('manage.weekSummary', {
          duration: common('duration', splitMinutes(plannedMinutes(week))),
          days: workedDays(week),
        });
      },
    },
    { title: t('manage.columns.timezone'), dataIndex: 'timezone' },
    {
      title: t('manage.columns.createdBy'),
      render: (_, { createdBy }) => fullName(createdBy),
    },
    {
      align: 'right',
      render: (_, schedule) => (
        <Dropdown
          trigger={['click']}
          menu={{
            items: [
              {
                key: 'edit',
                icon: <Pencil size={16} />,
                label: (
                  <Link
                    href={`${tabs.scheduleManagement.href}/${schedule.id}/edit`}
                  >
                    {t('detail.edit')}
                  </Link>
                ),
              },
              ...actionsFor(schedule).map(({ icon: Icon, ...action }) => ({
                ...action,
                icon: <Icon size={16} />,
              })),
            ],
          }}
        >
          <Button
            variant="secondary"
            icon={Ellipsis}
            className="schedule-manage__row-action"
            aria-label={`${t('manage.actions')} – ${schedule.name}`}
          />
        </Dropdown>
      ),
    },
  ];

  return (
    <main className="app-schedule schedule-manage">
      <div className="app-schedule-head">
        <div className="global-head">
          <h1 className="global-head__title">{t('manage.title')}</h1>
          <p className="global-head__subtitle">{t('manage.subtitle')}</p>
        </div>
        <Link
          href={`${tabs.scheduleManagement.href}/new`}
          className="button primary"
        >
          <Plus size={18} aria-hidden="true" />
          {t('manage.newSchedule')}
        </Link>
      </div>

      <section className="card schedule-manage-card">
        <div className="schedule-manage-card__head">
          <Segmented
            options={(['active', 'archived'] as const).map((value) => ({
              value,
              label: t(`manage.status.${value}`),
            }))}
            value={query.status}
            onChange={(status) => setQuery({ ...query, status, page: 1 })}
          />
          <Input.Search
            className="schedule-manage__search"
            placeholder={t('manage.searchPlaceholder')}
            allowClear
            onSearch={(name) =>
              setQuery({ ...query, name: name.trim() || undefined, page: 1 })
            }
          />
        </div>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={data?.items}
          loading={isLoading}
          locale={{
            emptyText: t(
              error
                ? 'loadError'
                : query.status === 'archived'
                  ? 'manage.emptyArchived'
                  : 'manage.empty',
            ),
          }}
          scroll={{ x: 'max-content' }}
          pagination={{
            current: query.page,
            total: data?.meta.total,
            hideOnSinglePage: true,
            showSizeChanger: false,
            onChange: (page) => setQuery({ ...query, page }),
          }}
        />
      </section>
    </main>
  );
}
