import type { PrismaService } from '../../prisma/prisma.service';
import type { AuthTypes } from '../auth.types';

export async function sessionRolesHook(ctx: AuthTypes, prisma: PrismaService) {
  const response = ctx.context.returned;
  if (
    !ctx.request ||
    !response ||
    typeof response !== 'object' ||
    !('user' in response)
  )
    return;

  const { user } = response;
  if (
    !user ||
    typeof user !== 'object' ||
    !('id' in user) ||
    typeof user.id !== 'string'
  )
    return;

  const assignments = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      managedTeams: { take: 1, select: { id: true } },
      managedOrganizations: { take: 1, select: { id: true } },
    },
  });
  if (!assignments) return ctx.json(null);

  return ctx.json({
    ...response,
    user: {
      ...user,
      isTeamManager: assignments.managedTeams.length > 0,
      isOrganizationManager: assignments.managedOrganizations.length > 0,
    },
  });
}
