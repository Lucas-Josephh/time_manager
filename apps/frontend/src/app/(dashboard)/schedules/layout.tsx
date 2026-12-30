'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { tabs } from '@/config/navigation';
import { authClient, canManageSchedules } from '@/lib/auth-client';

/** Send users who cannot manage schedules back to their own. */
export default function SchedulesLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const isAllowed = canManageSchedules(session?.user);

  useEffect(() => {
    if (!isPending && !isAllowed) router.replace(tabs.schedule.href);
  }, [isAllowed, isPending, router]);

  return isAllowed && children;
}
