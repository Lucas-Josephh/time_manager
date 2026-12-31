import { useState } from 'react';
import { Drawer } from 'antd';
import { useTranslations } from 'next-intl';
import {
  fullName,
  scheduleApi,
  type Schedule,
  type ScheduleInput,
  type UserSummary,
} from '@/lib/api';
import {
  isReady,
  toAssignInput,
  type EffectiveDate,
} from '@/lib/effective-date';
import { useScheduleNotify } from '@/hooks/useScheduleNotify';
import { EffectiveDateField } from '../EffectiveDateField/EffectiveDateField';
import { ScheduleEditor } from '../ScheduleEditor/ScheduleEditor';
import './UserScheduleDrawer.scss';

/** Gives an employee a version of their own of the schedule they share. */
export function UserScheduleDrawer({
  user,
  schedule,
  onClose,
  onSaved,
}: {
  user: UserSummary;
  schedule: Schedule;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations('SchedulePage.drawer');
  const notify = useScheduleNotify();
  const [start, setStart] = useState<EffectiveDate>({ date: null });
  const name = fullName(user);

  const handleSubmit = async (input: ScheduleInput) => {
    // Saved as a new version: colleagues keep the schedule they share.
    const { id } = await scheduleApi.update(schedule.id, input);
    try {
      await scheduleApi.assign(id, {
        userIds: [user.id],
        ...toAssignInput(start),
      });
    } catch (failure) {
      // Nobody got this version: do not leave it in the list.
      await scheduleApi.delete(id).catch(() => {});
      throw failure;
    }
    notify.success(t('saved', { name }), input.name);
    onSaved();
  };

  return (
    <Drawer
      open
      onClose={onClose}
      size="min(1240px, 100vw)"
      title={t('title', { name })}
    >
      <div className="user-schedule">
        <p className="user-schedule__notice">{t('editNotice', { name })}</p>
        <ScheduleEditor
          initial={{
            name: schedule.name.includes(name)
              ? schedule.name
              : `${schedule.name} – ${name}`,
            timezone: schedule.timezone,
            weeklySchedule: schedule.weeklySchedule,
          }}
          submitLabel={t('save')}
          disabled={!isReady(start)}
          onCancel={onClose}
          onSubmit={handleSubmit}
        >
          <EffectiveDateField value={start} onChange={setStart} />
        </ScheduleEditor>
      </div>
    </Drawer>
  );
}
