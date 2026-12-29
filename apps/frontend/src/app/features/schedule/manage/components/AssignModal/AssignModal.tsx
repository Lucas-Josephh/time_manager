import { useState, type ReactNode } from 'react';
import { Modal, type ModalProps } from 'antd';
import { useTranslations } from 'next-intl';
import { useScheduleNotify } from '@/hooks/useScheduleNotify';
import { scheduleApi, type Schedule } from '@/lib/api';
import { isReady, nextMonday, toAssignInput } from '@/lib/effective-date';
import { EffectiveDateField } from '../EffectiveDateField/EffectiveDateField';
import './AssignModal.scss';

/** Give `schedule` to the users picked in `children`, from a chosen date. */
export function AssignModal({
  schedule,
  userIds,
  success,
  onAssigned,
  children,
  ...modal
}: Pick<
  ModalProps,
  'title' | 'okText' | 'cancelText' | 'width' | 'mask' | 'onCancel'
> & {
  schedule: Schedule;
  userIds: string[];
  /** Title of the notification once assigned. */
  success: string;
  onAssigned: () => void;
  children: ReactNode;
}) {
  const t = useTranslations('SchedulePage.assign');
  const notify = useScheduleNotify();
  const [start, setStart] = useState(nextMonday);
  const [isSaving, setIsSaving] = useState(false);

  const handleAssign = async () => {
    setIsSaving(true);
    try {
      await scheduleApi.assign(schedule.id, {
        userIds,
        ...toAssignInput(start),
      });
      notify.success(success, schedule.name);
      onAssigned();
    } catch (error) {
      notify.error(t('error'), error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      {...modal}
      open
      okButtonProps={{ disabled: userIds.length === 0 || !isReady(start) }}
      confirmLoading={isSaving}
      onOk={handleAssign}
    >
      <div className="assign-modal">
        {children}
        <EffectiveDateField value={start} onChange={setStart} />
      </div>
    </Modal>
  );
}
