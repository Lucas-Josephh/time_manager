import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ValidationException } from '../../common/validation/validation.exception';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ScheduleAssignmentService } from '../../schedule/services/assignment/schedule-assignment.service';
import { readClockLimits, type ClockLimits } from '../clock-limits';
import { isLunchBreak, summarizeDay } from '../clock-summary';
import { addDays, toInstant, toLocalDate } from '../local-time';

const sessionFields = {
  id: true,
  startedAt: true,
  lunchAt: true,
  backToWorkAt: true,
  endedAt: true,
} satisfies Prisma.WorkSessionSelect;

/** Longest period, in days, that a single summary can cover. */
const MAX_SUMMARY_DAYS = 31;

@Injectable()
export class ClockService {
  private readonly limits: ClockLimits;

  constructor(
    private readonly prisma: PrismaService,
    private readonly assignmentService: ScheduleAssignmentService,
    config: ConfigService,
  ) {
    this.limits = readClockLimits(config);
  }

  /** The open or last ended session, and the last one when it was cancelled. */
  async current(userId: string) {
    await this.cancelForgotten(userId, new Date());

    const latest = await this.prisma.workSession.findFirst({
      where: { userId },
      orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
      select: { ...sessionFields, cancelledAt: true },
    });
    const session = await this.prisma.workSession.findFirst({
      where: { userId, cancelledAt: null },
      orderBy: [
        { endedAt: { sort: 'desc', nulls: 'first' } },
        { startedAt: 'desc' },
        { id: 'desc' },
      ],
      select: sessionFields,
    });
    return { session, cancelledSession: latest?.cancelledAt ? latest : null };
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
        select: {
          startedAt: true,
          lunchAt: true,
          backToWorkAt: true,
          endedAt: true,
          cancelledAt: true,
        },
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
      days.push(
        summarizeDay(date, sessions, assignments, now, this.limits.maxDailyMs),
      );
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

    await this.cancelForgotten(userId, startedAt);

    // Clocking in during the lunch break is the return to work.
    const onLunch = await this.prisma.workSession.findFirst({
      where: {
        userId,
        endedAt: null,
        cancelledAt: null,
        lunchAt: { not: null },
        backToWorkAt: null,
      },
      select: { id: true },
    });
    if (onLunch) {
      await this.prisma.workSession.updateMany({
        where: { id: onLunch.id, backToWorkAt: null },
        data: { backToWorkAt: startedAt },
      });
      const session = await this.prisma.workSession.findUniqueOrThrow({
        where: { id: onLunch.id },
        select: sessionFields,
      });
      return { session };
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

  /**
   * A clock-out during the planned lunch break starts the break of the day;
   * any other one ends the session.
   */
  async stop(userId: string, id: string) {
    const now = new Date();
    await this.cancelForgotten(userId, now);

    const open = await this.prisma.workSession.findFirst({
      where: { id, userId, endedAt: null, cancelledAt: null },
      select: {
        lunchAt: true,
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
    });
    if (open) {
      const startsLunch = !open.lunchAt && isLunchBreak(now, open.workSchedule);
      await this.prisma.workSession.updateMany({
        where: {
          id,
          userId,
          endedAt: null,
          cancelledAt: null,
          lunchAt: open.lunchAt,
        },
        data: startsLunch ? { lunchAt: now } : { endedAt: now },
      });
    }

    const session = await this.prisma.workSession.findUnique({
      where: { id, userId },
      select: { ...sessionFields, cancelledAt: true },
    });

    if (!session) {
      throw new NotFoundException('work_session_not_found');
    }
    if (session.cancelledAt) {
      throw new ConflictException('work_session_cancelled');
    }

    return { session };
  }

  /**
   * Cancel the open session of a user whose clock-out was forgotten: it is still
   * open long after the first arrival of the day it started on.
   */
  private async cancelForgotten(userId: string, now: Date) {
    const open = await this.prisma.workSession.findFirst({
      where: { userId, endedAt: null, cancelledAt: null },
      select: {
        id: true,
        startedAt: true,
        workSchedule: { select: { timezone: true } },
      },
    });
    if (!open) return;

    const { timezone } = open.workSchedule;
    const day = toLocalDate(open.startedAt, timezone);
    const first = await this.prisma.workSession.findFirst({
      where: {
        userId,
        startedAt: {
          gte: toInstant(day, '00:00', timezone),
          lte: open.startedAt,
        },
      },
      orderBy: { startedAt: 'asc' },
      select: { startedAt: true },
    });
    const arrival = first?.startedAt ?? open.startedAt;
    if (now.getTime() - arrival.getTime() <= this.limits.maxDaySpanMs) return;

    await this.prisma.workSession.updateMany({
      where: { id: open.id, endedAt: null, cancelledAt: null },
      data: { cancelledAt: now },
    });
  }
}
