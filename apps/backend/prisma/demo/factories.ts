import type { Prisma } from '../../src/generated/prisma/client';
import type { DayOfWeek } from '../../src/generated/prisma/enums';
import { SCHEDULE_DAYS } from '../../src/schedule/schedule-week';
import { buildUserName } from '../../src/user/utils/build-user-name';

export function buildUser({
  firstname,
  lastname,
  emailVerified = true,
  mustChangePassword = false,
  ...fields
}: Omit<Prisma.UserCreateManyInput, 'name'>) {
  return {
    ...fields,
    firstname,
    lastname,
    name: buildUserName(firstname, lastname),
    emailVerified,
    mustChangePassword,
  } satisfies Prisma.UserCreateManyInput;
}

export function buildCredential(userId: string, passwordHash: string) {
  return {
    id: `credential-${userId}`,
    userId,
    accountId: userId,
    providerId: 'credential',
    password: passwordHash,
  } satisfies Prisma.AccountCreateManyInput;
}

type TimeSlot = Pick<Prisma.TimeSlotCreateManyInput, 'startTime' | 'endTime'>;
type WeeklySlots = Partial<Record<DayOfWeek, readonly TimeSlot[]>>;

export function buildWorkSchedule(
  fields: Prisma.WorkScheduleCreateManyInput & { id: string },
  week: WeeklySlots,
) {
  return {
    ...fields,
    days: {
      create: SCHEDULE_DAYS.map((dayOfWeek) => ({
        id: `${fields.id}-${dayOfWeek.toLowerCase()}`,
        dayOfWeek,
        timeSlots: {
          create: (week[dayOfWeek] ?? []).map((slot, index) => ({
            ...slot,
            id: `${fields.id}-${dayOfWeek.toLowerCase()}-${index + 1}`,
          })),
        },
      })),
    },
  } satisfies Prisma.WorkScheduleUncheckedCreateInput;
}

export function buildScheduleAssignment(
  userId: string,
  workScheduleId: string,
  effectiveFrom: Date,
) {
  return {
    id: `${userId}-assignment-${effectiveFrom.toISOString()}`,
    userId,
    workScheduleId,
    effectiveFrom,
  } satisfies Prisma.UserWorkScheduleAssignmentCreateManyInput;
}

export function buildWorkSession({
  id,
  userId,
  workScheduleId,
  startedAt,
  endedAt = null,
  globalInDay = startedAt,
}: Pick<Prisma.WorkSessionCreateManyInput, 'userId' | 'workScheduleId'> & {
  id: string;
  startedAt: Date;
  endedAt?: Date | null;
  /** Midnight of the day plus the time worked up to the end of this session. */
  globalInDay?: Date;
}) {
  return {
    id,
    userId,
    workScheduleId,
    startedAt,
    endedAt,
    globalInDay,
    createdAt: startedAt,
    updatedAt: endedAt ?? startedAt,
  } satisfies Prisma.WorkSessionCreateManyInput;
}
