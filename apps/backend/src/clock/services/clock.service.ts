import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ValidationException } from '../../common/validation/validation.exception';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ScheduleAssignmentService } from '../../schedule/services/assignment/schedule-assignment.service';
import { summarizeDay } from '../clock-summary';
import { addDays } from '../local-time';

const sessionFields = {
  id: true,
  startedAt: true,
  endedAt: true,
} satisfies Prisma.WorkSessionSelect;

/** Longest period, in days, that a single summary can cover. */
const MAX_SUMMARY_DAYS = 31;

@Injectable()
export class ClockService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly assignmentService: ScheduleAssignmentService,
  ) {}

  async current(userId: string) {
    const session = await this.prisma.workSession.findFirst({
      where: { userId },
      orderBy: [
        { endedAt: { sort: 'desc', nulls: 'first' } },
        { startedAt: 'desc' },
        { id: 'desc' },
      ],
      select: sessionFields,
    });
    return { session };
  }

  /** One summary per calendar day, `from` and `to` (YYYY-MM-DD) included. */
  async summary(userId: string, from: string, to: string) {
    if (to < from) {
      throw ValidationException.forField('to', 'period_end_before_start');
    }
    if (to >= addDays(from, MAX_SUMMARY_DAYS)) {
      throw ValidationException.forField('to', 'period_too_long');
    }

    // Wide enough for the period in any time zone; each day keeps its own part.
    const lowest = new Date(addDays(from, -1));
    const highest = new Date(addDays(to, 2));
    const [sessions, assignments] = await Promise.all([
      this.prisma.workSession.findMany({
        where: { userId, startedAt: { gte: lowest, lt: highest } },
        orderBy: [{ startedAt: 'asc' }, { id: 'asc' }],
        select: { startedAt: true, endedAt: true },
      }),
      this.prisma.userWorkScheduleAssignment.findMany({
        where: { userId, effectiveFrom: { lt: highest } },
        orderBy: { effectiveFrom: 'asc' },
        select: {
          effectiveFrom: true,
          workSchedule: {
            select: {
              timezone: true,
              days: {
                select: {
                  dayOfWeek: true,
                  timeSlots: { select: { startTime: true, endTime: true } },
                },
              },
            },
          },
        },
      }),
    ]);

    const now = new Date();
    const days = [];
    for (let date = from; date <= to; date = addDays(date, 1)) {
      days.push(summarizeDay(date, sessions, assignments, now));
    }
    return { days };
  }

  async start(userId: string) {
    const startedAt = new Date();
    const { assignment } = await this.assignmentService.current(
      userId,
      startedAt.toISOString(),
      userId,
    );

    if (!assignment) {
      throw new ConflictException('work_schedule_required');
    }

    try {
      const session = await this.prisma.workSession.create({
        data: { userId, startedAt, workScheduleId: assignment.workScheduleId },
        select: sessionFields,
      });
      return { session };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('work_session_already_open');
      }
      throw error;
    }
  }

  async stop(userId: string, id: string) {
    await this.prisma.workSession.updateMany({
      where: { id, userId, endedAt: null },
      data: { endedAt: new Date() },
    });

    const session = await this.prisma.workSession.findUnique({
      where: { id, userId },
      select: sessionFields,
    });

    if (!session) {
      throw new NotFoundException('work_session_not_found');
    }

    return { session };
  }
}
