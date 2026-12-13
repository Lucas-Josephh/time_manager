import { createAuthMiddleware } from 'better-auth/api';
import type { PrismaService } from '../prisma/prisma.service';
import { updateProfileHook } from './hooks/update-profile.hook';
import { provisionUserHook } from './hooks/provision-user.hook';
import { validatePasswordHook } from './hooks/validate-password.hook';
import { passwordChangedHook } from './hooks/password-changed.hook';
import { sessionRolesHook } from './hooks/session-roles.hook';

/**
 * Creates authentication hooks for the application.
 * Includes 'before' and 'after' hooks for handling user authentication, profile updates, password validation, and provisioning.
 *
 * @returns An object containing 'before' and 'after' hooks for authentication.
 */
export function betterAuthHooks(prisma: PrismaService) {
  return {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === '/update-user') return updateProfileHook(ctx);

      provisionUserHook(ctx);
      await validatePasswordHook(ctx);
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path === '/get-session')
        return sessionRolesHook(ctx, prisma);
      await passwordChangedHook(ctx);
    }),
  };
}
