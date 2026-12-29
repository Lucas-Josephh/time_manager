import { useState } from 'react';
import { Alert, Drawer, Skeleton } from 'antd';
import { CalendarClock, Pencil } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Button from '@/components/button/Button';
import WeekNavigator from '@/components/week-navigator/WeekNavigator';
import { useApiQuery } from '@/hooks/useApiQuery';
import {
  fullName,
  scheduleApi,
  type ScheduleInput,
  type UserSummary,
} from '@/lib/api';
import { assignedWeek, plannedMinutes } from '@/lib/schedule';
import {
  addDays,
  formatWeek,
  mondayOf,
  shiftWeeks,
  splitMinutes,
  toIsoDate,
} from '@/lib/timesheet';
import { EffectiveDateField } from '../EffectiveDateField/EffectiveDateField';
import {
  isReady,
  toAssignInput,
  type EffectiveDate,
} from '@/lib/effective-date';
import { ScheduleEditor } from '../ScheduleEditor/ScheduleEditor';
import { useScheduleNotify } from '@/hooks/useScheduleNotify';
import { WeekGrid } from '../../../components/WeekGrid/WeekGrid';
import './UserScheduleDrawer.scss';

/** An employee's weeks, and a schedule of their own when a manager edits it. */
export function UserScheduleDrawer({
  user,
  onClose,
  onChanged,
}: {
  user: UserSummary;
  onClose: () => void;
  onChanged: () => void;
}) {
  const t = useTranslations('SchedulePage');
  const common = useTranslations('Common');
  const locale = useLocale();
  const notify = useScheduleNotify();
  const [weekOffset, setWeekOffset] = useState(0);
  /** Set while the schedule is being edited. */
  const [start, setStart] = useState<EffectiveDate>();
  const name = fullName(user);
  const monday = mondayOf(shiftWeeks(weekOffset));

  // At the end of Sunday and Monday: the schedule may change midweek.
  const { data, error, isLoading, reload } = useApiQuery(
    `${user.id}:${toIsoDate(monday)}`,
    () =>
      Promise.all(
        [7, 1].map((days) =>
          scheduleApi.forUser(
            user.id,
            new Date(addDays(monday, days).getTime() - 1),
          ),
        ),
      ),
  );
  const assignments = (data ?? []).flatMap(
    ({ assignment }) => assignment ?? [],
  );
  const week = assignedWeek(assignments, monday);
  const source = data?.[0].assignment?.workSchedule;

  const handleSubmit = async (input: ScheduleInput) => {
    // Saved as a new version: colleagues keep the schedule they share.
    const { id } = await (source
      ? scheduleApi.update(source.id, input)
      : scheduleApi.create(input));
    try {
      await scheduleApi.assign(id, {
        userIds: [user.id],
        ...toAssignInput(start!),
      });
    } catch (failure) {
      // Nobody got this version: do not leave it in the list.
      await scheduleApi.delete(id).catch(() => {});
      throw failure;
    }
    notify.success(t('drawer.saved', { name }), input.name);
    setStart(undefined);
    reload();
    onChanged();
  };

  let content;
  if (error) {
    content = <Alert type="error" showIcon title={t('loadError')} />;
  } else if (isLoading) {
    content = <Skeleton active />;
  } else if (start) {
    content = (
      <>
        <p className="user-schedule__notice">
          {t('drawer.editNotice', { name })}
        </p>
        <ScheduleEditor
          initial={
            source && {
              name: source.name.includes(name)
                ? source.name
                : `${source.name} – ${name}`,
              timezone: source.timezone,
              weeklySchedule: source.weeklySchedule,
            }
          }
          submitLabel={t('drawer.save')}
          disabled={!isReady(start)}
          onCancel={() => setStart(undefined)}
          onSubmit={handleSubmit}
        >
          <EffectiveDateField value={start} onChange={setStart} />
        </ScheduleEditor>
      </>
    );
  } else {
    content = (
      <>
        <div className="user-schedule__head">
          <div className="user-schedule__summary">
            <span className="user-schedule__schedule">
              <CalendarClock size={16} aria-hidden="true" />
              {source?.name ?? t('noSchedule')}
            </span>
            <span className="user-schedule__total">
              {t('totalPlanned', {
                duration: common(
                  'duration',
                  splitMinutes(plannedMinutes(week)),
                ),
              })}
            </span>
          </div>
          <div className="user-schedule__actions">
            <Button
              variant="secondary"
              icon={Pencil}
              onClick={() =>
                // Now for the current week, else from the displayed Monday.
                setStart({ date: weekOffset === 0 ? null : toIsoDate(monday) })
              }
            >
              {t('drawer.edit')}
            </Button>
            <WeekNavigator
              label={formatWeek(monday, locale)}
              onPrevious={() => setWeekOffset(weekOffset - 1)}
              onNext={() => setWeekOffset(weekOffset + 1)}
            />
          </div>
        </div>
        <WeekGrid week={week} monday={monday} />
      </>
    );
  }

  return (
    <Drawer
      open
      onClose={onClose}
      size="min(1240px, 100vw)"
      title={t('drawer.title', { name })}
    >
      <div className="user-schedule">{content}</div>
    </Drawer>
  );
}
