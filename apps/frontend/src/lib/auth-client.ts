import { inferAdditionalFields } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

// Same-origin requests go through Next.js in development and Nginx in Docker.
export const authClient = createAuthClient({
  basePath: '/api/auth',
  plugins: [
    inferAdditionalFields({
      user: {
        firstname: { type: 'string', required: true },
        lastname: { type: 'string', required: true },
        isAdmin: { type: 'boolean', required: false, input: false },
        // Added to the session by the backend's session roles hook.
        isTeamManager: { type: 'boolean', required: false, input: false },
        isOrganizationManager: {
          type: 'boolean',
          required: false,
          input: false,
        },
      },
    }),
  ],
});

/** Same rule as the backend for creating and assigning schedules. */
export const canManageSchedules = (
  user?: typeof authClient.$Infer.Session.user,
) =>
  Boolean(user?.isAdmin || user?.isTeamManager || user?.isOrganizationManager);
