import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ScheduleAssignmentService } from '../../schedule/services/assignment/schedule-assignment.service';
import { ClockService } from './clock.service';

describe('ClockService', () => {
  const startedAt = new Date('2026-11-22T08:00:00Z');
  const endedAt = new Date('2026-11-22T12:00:00Z');
  const openSession = {
    id: 'session',
    startedAt,
    lunchAt: null,
    backToWorkAt: null,
    endedAt: null,
  };
  const closedSession = { ...openSession, endedAt };
  const assignmentService = { current: jest.fn() };
  const prisma = {
    workSession: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      updateMany: jest.fn(),
    },
    userWorkScheduleAssignment: { findMany: jest.fn() },
  };
  let service: ClockService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        ClockService,
        { provide: PrismaService, useValue: prisma },
        { provide: ScheduleAssignmentService, useValue: assignmentService },
        { provide: ConfigService, useValue: { get: () => undefined } },
      ],
    }).compile();
    service = module.get(ClockService);
    jest.useFakeTimers().setSystemTime(startedAt);
  });

  afterEach(() => jest.useRealTimers());

  /** What the search for a forgotten clock-out finds: the open session, then the first of its day. */
  const mockOpenSession = (start: Date, firstOfDay = start) =>
    prisma.workSession.findFirst
      .mockResolvedValueOnce({
        id: 'open',
        startedAt: start,
        workSchedule: { timezone: 'Europe/Paris' },
      })
      .mockResolvedValueOnce({ startedAt: firstOfDay });

  // Sunday 22 November 2026, Paris being one hour ahead of UTC: the planned
  // lunch break is 12:00 to 13:00 there, 11:00 to 12:00 in UTC.
  const workSchedule = {
    timezone: 'Europe/Paris',
    days: [
      {
        dayOfWeek: 'SUNDAY',
        timeSlots: [
          { startTime: '09:00', endTime: '12:00' },
          { startTime: '13:00', endTime: '17:00' },
        ],
      },
    ],
  };
  const duringLunch = new Date('2026-11-22T11:30:00Z');

  /** The forgotten clock-out search finds nothing, then the open session is read. */
  const mockOpenForStop = (lunchAt: Date | null = null) =>
    prisma.workSession.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ lunchAt, workSchedule });

  it('opens a session against the latest assignment effective at the server time', async () => {
    assignmentService.current.mockResolvedValue({
      assignment: { workScheduleId: 'schedule' },
    });
    prisma.workSession.create.mockResolvedValue(openSession);

    await expect(service.start('employee')).resolves.toEqual({
      session: openSession,
    });
    expect(assignmentService.current).toHaveBeenCalledWith(
      'employee',
      startedAt.toISOString(),
      'employee',
    );
    expect(prisma.workSession.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { userId: 'employee', workScheduleId: 'schedule', startedAt },
      }),
    );
  });

  it('rejects clock-in without a current assignment', async () => {
    assignmentService.current.mockResolvedValue({ assignment: null });

    await expect(service.start('employee')).rejects.toThrow(
      'work_schedule_required',
    );
    expect(prisma.workSession.create).not.toHaveBeenCalled();
  });

  it('reports a concurrent clock-in rejected by the unique index as a conflict', async () => {
    assignmentService.current.mockResolvedValue({
      assignment: { workScheduleId: 'schedule' },
    });
    prisma.workSession.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Duplicate', {
        clientVersion: 'test',
        code: 'P2002',
      }),
    );

    await expect(service.start('employee')).rejects.toThrow(
      'work_session_already_open',
    );
  });

  it('scopes the lookup to the employee and prioritizes an open session', async () => {
    mockOpenSession(startedAt);
    prisma.workSession.findFirst.mockResolvedValue(openSession);

    await expect(service.current('employee')).resolves.toEqual({
      session: openSession,
      cancelledSession: null,
    });
    expect(prisma.workSession.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'employee', cancelledAt: null },
        orderBy: expect.arrayContaining([
          { endedAt: { sort: 'desc', nulls: 'first' } },
        ]),
      }),
    );
  });

  it('ends the session at the current server time outside the lunch break', async () => {
    const lateDeparture = new Date('2026-11-22T21:00:00Z');
    jest.setSystemTime(lateDeparture);
    mockOpenForStop();
    prisma.workSession.updateMany.mockResolvedValue({ count: 1 });
    prisma.workSession.findUnique.mockResolvedValue({
      ...openSession,
      endedAt: lateDeparture,
    });

    await expect(service.stop('employee', 'session')).resolves.toEqual({
      session: { ...openSession, endedAt: lateDeparture },
    });
    expect(prisma.workSession.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'session',
        userId: 'employee',
        endedAt: null,
        cancelledAt: null,
        lunchAt: null,
      },
      data: { endedAt: lateDeparture },
    });
  });

  it('starts the lunch break on a clock-out during the planned break', async () => {
    jest.setSystemTime(duringLunch);
    mockOpenForStop();
    prisma.workSession.updateMany.mockResolvedValue({ count: 1 });
    prisma.workSession.findUnique.mockResolvedValue({
      ...openSession,
      lunchAt: duringLunch,
    });

    await service.stop('employee', 'session');

    expect(prisma.workSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ lunchAt: null }),
        data: { lunchAt: duringLunch },
      }),
    );
  });

  it('ends the session on a clock-out once the lunch break is clocked', async () => {
    jest.setSystemTime(duringLunch);
    const lunchAt = new Date('2026-11-22T11:10:00Z');
    mockOpenForStop(lunchAt);
    prisma.workSession.updateMany.mockResolvedValue({ count: 1 });
    prisma.workSession.findUnique.mockResolvedValue(openSession);

    await service.stop('employee', 'session');

    expect(prisma.workSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ lunchAt }),
        data: { endedAt: duringLunch },
      }),
    );
  });

  it('returns from the lunch break on a clock-in, without opening a session', async () => {
    const lunchAt = new Date('2026-11-22T11:00:00Z');
    const back = new Date('2026-11-22T12:00:00Z');
    jest.setSystemTime(back);
    assignmentService.current.mockResolvedValue({
      assignment: { workScheduleId: 'schedule' },
    });
    // No forgotten clock-out, then the session on its lunch break.
    prisma.workSession.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'session' });
    prisma.workSession.updateMany.mockResolvedValue({ count: 1 });
    prisma.workSession.findUniqueOrThrow.mockResolvedValue({
      ...openSession,
      lunchAt,
      backToWorkAt: back,
    });

    await expect(service.start('employee')).resolves.toEqual({
      session: { ...openSession, lunchAt, backToWorkAt: back },
    });
    expect(prisma.workSession.updateMany).toHaveBeenCalledWith({
      where: { id: 'session', backToWorkAt: null },
      data: { backToWorkAt: back },
    });
    expect(prisma.workSession.create).not.toHaveBeenCalled();
  });

  it('preserves the original end time on a retried departure', async () => {
    jest.setSystemTime(new Date('2026-11-23T08:00:00Z'));
    // The session is already ended: there is no open session to update.
    prisma.workSession.findUnique.mockResolvedValue(closedSession);

    await expect(service.stop('employee', 'session')).resolves.toEqual({
      session: closedSession,
    });
    expect(prisma.workSession.updateMany).not.toHaveBeenCalled();
  });

  it('cannot close or read another employee’s session', async () => {
    prisma.workSession.findUnique.mockResolvedValue(null);

    await expect(service.stop('other', 'session')).rejects.toThrow(
      'work_session_not_found',
    );
    expect(prisma.workSession.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'session',
          userId: 'other',
          endedAt: null,
          cancelledAt: null,
        },
      }),
    );
    expect(prisma.workSession.updateMany).not.toHaveBeenCalled();
    expect(prisma.workSession.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'session', userId: 'other' },
      }),
    );
  });

  describe('when the clock-out was forgotten', () => {
    const cancelled = { ...openSession, cancelledAt: new Date() };
    const expectCancelled = (at: Date) =>
      expect(prisma.workSession.updateMany).toHaveBeenCalledWith({
        where: { id: 'open', endedAt: null, cancelledAt: null },
        data: { cancelledAt: at },
      });

    it('counts 13 hours from the first arrival of the day', async () => {
      // The session itself has only been open for 8 hours.
      const firstOfDay = new Date('2026-11-22T03:00:00Z');
      const limit = new Date('2026-11-22T16:00:00Z');

      jest.setSystemTime(limit);
      mockOpenSession(startedAt, firstOfDay);
      await service.current('employee');
      expect(prisma.workSession.updateMany).not.toHaveBeenCalled();

      const after = new Date(limit.getTime() + 1);
      jest.setSystemTime(after);
      mockOpenSession(startedAt, firstOfDay);
      await service.current('employee');
      expectCancelled(after);
    });

    it('reports the cancelled session until the next clock-in', async () => {
      prisma.workSession.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(cancelled)
        .mockResolvedValueOnce(closedSession);

      await expect(service.current('employee')).resolves.toEqual({
        session: closedSession,
        cancelledSession: cancelled,
      });
    });

    it('cancels it before opening a new session', async () => {
      const nextMorning = new Date('2026-11-23T08:00:00Z');
      jest.setSystemTime(nextMorning);
      assignmentService.current.mockResolvedValue({
        assignment: { workScheduleId: 'schedule' },
      });
      mockOpenSession(startedAt);
      prisma.workSession.create.mockResolvedValue(openSession);

      await service.start('employee');

      expectCancelled(nextMorning);
      expect(
        prisma.workSession.updateMany.mock.invocationCallOrder[0],
      ).toBeLessThan(prisma.workSession.create.mock.invocationCallOrder[0]);
    });

    it('refuses a late departure', async () => {
      prisma.workSession.findUnique.mockResolvedValue(cancelled);

      await expect(service.stop('employee', 'session')).rejects.toThrow(
        'work_session_cancelled',
      );
    });
  });

  it('summarizes every day of the period from the sessions of the user', async () => {
    prisma.workSession.findMany.mockResolvedValue([closedSession]);
    prisma.userWorkScheduleAssignment.findMany.mockResolvedValue([]);

    const { days } = await service.summary(
      'employee',
      '2026-11-21',
      '2026-11-23',
    );

    expect(days.map(({ date }) => date)).toEqual([
      '2026-11-21',
      '2026-11-22',
      '2026-11-23',
    ]);
    expect(days[1]).toMatchObject({
      clockIn: startedAt,
      clockOut: endedAt,
      workedMinutes: 240,
    });
    for (const { findMany } of [
      prisma.workSession,
      prisma.userWorkScheduleAssignment,
    ]) {
      expect(findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ userId: 'employee' }),
        }),
      );
    }
  });

  it.each([
    ['ends before it starts', '2026-11-22', '2026-11-21'],
    ['exceeds 31 days', '2026-11-01', '2026-12-02'],
  ])('rejects a period that %s', async (_case, from, to) => {
    await expect(service.summary('employee', from, to)).rejects.toThrow(
      'validation_failed',
    );
    expect(prisma.workSession.findMany).not.toHaveBeenCalled();
  });
});
