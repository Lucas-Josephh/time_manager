import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ScheduleAssignmentService } from '../../schedule/services/assignment/schedule-assignment.service';
import { ClockService } from './clock.service';

describe('ClockService', () => {
  const startedAt = new Date('2026-11-22T08:00:00Z');
  const endedAt = new Date('2026-11-22T12:00:00Z');
  const openSession = { id: 'session', startedAt, endedAt: null };
  const closedSession = { ...openSession, endedAt };
  const assignmentService = { current: jest.fn() };
  const prisma = {
    workSession: {
      count: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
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

  it('closes a session using the current server time', async () => {
    const lateDeparture = new Date('2026-11-22T21:00:00Z');
    mockOpenSession(startedAt);
    jest.setSystemTime(lateDeparture);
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
      },
      data: { endedAt: lateDeparture },
    });
  });

  it('preserves the original end time on a retried departure', async () => {
    jest.setSystemTime(new Date('2026-11-23T08:00:00Z'));
    prisma.workSession.updateMany.mockResolvedValue({ count: 0 });
    prisma.workSession.findUnique.mockResolvedValue(closedSession);

    await expect(service.stop('employee', 'session')).resolves.toEqual({
      session: closedSession,
    });
    expect(prisma.workSession.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'session',
        userId: 'employee',
        endedAt: null,
        cancelledAt: null,
      },
      data: { endedAt: new Date('2026-11-23T08:00:00Z') },
    });
  });

  it('cannot close or read another employee’s session', async () => {
    prisma.workSession.updateMany.mockResolvedValue({ count: 0 });
    prisma.workSession.findUnique.mockResolvedValue(null);

    await expect(service.stop('other', 'session')).rejects.toThrow(
      'work_session_not_found',
    );
    expect(prisma.workSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'session',
          userId: 'other',
          endedAt: null,
          cancelledAt: null,
        },
      }),
    );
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

  it('lists the sessions of the user only, latest first', async () => {
    prisma.workSession.findMany.mockResolvedValue([openSession]);
    prisma.workSession.count.mockResolvedValue(12);

    await expect(
      service.sessions('employee', { page: 3, limit: 5 }),
    ).resolves.toEqual({
      items: [openSession],
      meta: { total: 12, page: 3, limit: 5, totalPages: 3 },
    });
    expect(prisma.workSession.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'employee' },
        orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
        skip: 10,
        take: 5,
      }),
    );
    expect(prisma.workSession.count).toHaveBeenCalledWith({
      where: { userId: 'employee' },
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
