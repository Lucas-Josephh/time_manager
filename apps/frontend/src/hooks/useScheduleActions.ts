import { App } from 'antd';
import { Archive, ArchiveRestore, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { scheduleApi, type Schedule } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { useScheduleNotify } from '@/hooks/useScheduleNotify';

/** What the user may do to a schedule, as menu items or buttons. */
export function useScheduleActions(
  onChanged: () => void,
  onDeleted = onChanged,
) {
  const t = useTranslations('SchedulePage.lifecycle');
  const { modal } = App.useApp();
  const notify = useScheduleNotify();
  const user = authClient.useSession().data?.user;

  return (schedule: Schedule) => {
    // Same rule as the backend: admins, and the manager who created it.
    if (!user?.isAdmin && user?.id !== schedule.createdBy.id) return [];
    const { id, name, archivedAt, canDelete } = schedule;

    const run = async (
      request: Promise<unknown>,
      success: string,
      onSuccess: () => void,
    ) => {
      try {
        await request;
        notify.success(success, name);
        onSuccess();
      } catch (error) {
        notify.error(t('changeError'), error);
      }
    };

    const toggleArchive = archivedAt
      ? {
          key: 'restore',
          label: t('restore'),
          icon: ArchiveRestore,
          danger: false,
          onClick: () => run(scheduleApi.restore(id), t('restored'), onChanged),
        }
      : {
          key: 'archive',
          label: t('archive'),
          icon: Archive,
          danger: false,
          onClick: () => run(scheduleApi.archive(id), t('archived'), onChanged),
        };
    if (!canDelete) return [toggleArchive];

    const remove = {
      key: 'delete',
      label: t('delete'),
      icon: Trash2,
      danger: true,
      onClick: () => {
        modal.confirm({
          icon: null,
          closable: true,
          width: 520,
          title: t('deleteTitle', { name }),
          content: t('deleteConfirmation'),
          okText: t('delete'),
          okButtonProps: { danger: true },
          onOk: () => run(scheduleApi.delete(id), t('deleted'), onDeleted),
        });
      },
    };
    return [toggleArchive, remove];
  };
}
