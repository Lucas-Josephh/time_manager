import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ScheduleAssignmentService } from '../../schedule/services/assignment/schedule-assignment.service';
import { isSameDay, startOfDay } from '../work-day';

const sessionFields = {
  id: true,
  startedAt: true,
  endedAt: true,
  globalInDay: true,
} satisfies Prisma.WorkSessionSelect;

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

  /** The user's sessions that started in [from, to), oldest first. */
  async sessions(userId: string, from: Date, to: Date) {
    const sessions = await this.prisma.workSession.findMany({
      where: { userId, startedAt: { gte: from, lt: to } },
      orderBy: [{ startedAt: 'asc' }, { id: 'asc' }],
      take: 1000,
      select: sessionFields,
    });
    return { sessions };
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

    // The day's running total continues from the last session of the same day.
    const { timezone } = assignment.workSchedule;
    const previous = await this.prisma.workSession.findFirst({
      where: { userId },
      orderBy: { startedAt: 'desc' },
      select: { globalInDay: true },
    });
    const globalInDay =
      previous && isSameDay(previous.globalInDay, startedAt, timezone)
        ? previous.globalInDay
        : startOfDay(startedAt, timezone);

    try {
      const session = await this.prisma.workSession.create({
        data: {
          userId,
          startedAt,
          globalInDay,
          workScheduleId: assignment.workScheduleId,
        },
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
    const open = await this.prisma.workSession.findFirst({
      where: { id, userId, endedAt: null },
      select: { startedAt: true, globalInDay: true },
    });
    if (open) {
      const endedAt = new Date();
      // Add the hours, minutes and seconds of this session to the day's total.
      const worked = Math.max(0, endedAt.getTime() - open.startedAt.getTime());
      await this.prisma.workSession.updateMany({
        where: { id, userId, endedAt: null },
        data: {
          endedAt,
          globalInDay: new Date(open.globalInDay.getTime() + worked),
        },
      });
    }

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
