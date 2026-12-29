import type { Prisma } from '../generated/prisma/client';

/** What keeps a schedule from being deleted: any trace of its use. */
export const scheduleUsage = {
  select: {
    usersAssignments: true,
    workSessions: true,
    derivedSchedules: true,
  },
} satisfies Prisma.WorkScheduleCountOutputTypeDefaultArgs;

type ScheduleUsage = Record<keyof typeof scheduleUsage.select, number>;

/** Error code of the first use found, or null when it was never used. */
export function deletionConflict(usage: ScheduleUsage): string | null {
  if (usage.usersAssignments) return 'schedule_has_assignments';
  if (usage.workSessions) return 'schedule_has_work_sessions';
  if (usage.derivedSchedules) return 'schedule_has_derived_versions';
  return null;
}

export const scheduleDetails = {
  _count: scheduleUsage,
  createdBy: { select: { id: true, firstname: true, lastname: true } },
  days: {
    orderBy: { dayOfWeek: 'asc' },
    include: { timeSlots: { orderBy: { startTime: 'asc' } } },
  },
} satisfies Prisma.WorkScheduleInclude;
