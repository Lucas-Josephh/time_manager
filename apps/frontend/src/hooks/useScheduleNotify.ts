import { useTranslations } from 'next-intl';
import useAppNotification from '@/hooks/useAppNotification';
import { ApiError } from '@/lib/api';

/** Notifications of the schedule screens; errors come with a readable reason. */
export function useScheduleNotify() {
  const t = useTranslations('SchedulePage.codes');
  const { notify } = useAppNotification();

  return {
    success: (title: string, description: string) =>
      notify('success', { title, description }),
    error: (title: string, error: unknown) => {
      const code = error instanceof ApiError ? error.message : 'unknown_error';
      const key = code as Parameters<typeof t>[0];
      notify('error', {
        title,
        description: t(t.has(key) ? key : 'unknown_error'),
      });
    },
  };
}
