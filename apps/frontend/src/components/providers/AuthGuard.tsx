'use client';

import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';
import { tabs } from '@/config/navigation';

export default function AuthGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const isPublicRoute = pathname === tabs.login.href;
  const isAdminRoute = pathname === tabs.register.href;
  const isAuthenticated = Boolean(session?.user);
  const isAdmin = session?.user.isAdmin === true;
  const isForbidden = isAdminRoute && isAuthenticated && !isAdmin;

  useEffect(() => {
    if (isPending || isPublicRoute) return;

    if (!isAuthenticated) {
      router.replace(tabs.login.href);
    } else if (isForbidden) {
      router.replace(tabs.dashboard.href);
    }
  }, [isAuthenticated, isForbidden, isPending, isPublicRoute, router]);

  if (isPublicRoute) return children;
  if (isPending || !isAuthenticated || isForbidden) return null;

  return children;
}
