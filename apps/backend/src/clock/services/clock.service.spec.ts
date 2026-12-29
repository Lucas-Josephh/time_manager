import { Test } from '@nestjs/testing';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ScheduleAssignmentService } from '../../schedule/services/assignment/schedule-assignment.service';
import { ClockService } from './clock.service';

describe('ClockService', () => {
  const startedAt = new Date('2026-11-22T08:00:00Z');
  const endedAt = new Date('2026-11-22T12:00:00Z');
  // Midnight of 2026-11-22 in Paris.
  const dayStart = new Date('2026-11-21T23:00:00Z');
  const assignment = {
    workScheduleId: 'schedule',
    workSchedule: { timezone: 'Europe/Paris' },
  };
  const openSession = {
    id: 'session',
    startedAt,
    endedAt: null,
    globalInDay: dayStart,
  };
  const closedSession = { ...openSession, endedAt };
  const assignmentService = { current: jest.fn() };
  const prisma = {
    workSession: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
  };
  let service: ClockService;

  beforeEach(async () => {
    jest.resetAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        ClockService,
        { provide: PrismaService, useValue: prisma },
        { provide: ScheduleAssignmentService, useValue: assignmentService },
      ],
    }).compile();
    service = module.get(ClockService);
    jest.useFakeTimers().setSystemTime(startedAt);
  });

  afterEach(() => jest.useRealTimers());

  it('opens a session against the latest assignment effective at the server time', async () => {
    assignmentService.current.mockResolvedValue({ assignment });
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
        data: {
          userId: 'employee',
          workScheduleId: 'schedule',
          startedAt,
          globalInDay: dayStart,
        },
      }),
    );
  });

  it('continues the day total of an earlier session of the same day', async () => {
    const total = new Date('2026-11-22T02:30:00Z');
    assignmentService.current.mockResolvedValue({ assignment });
    prisma.workSession.findFirst.mockResolvedValue({ globalInDay: total });
    prisma.workSession.create.mockResolvedValue(openSession);

    await service.start('employee');

    expect(prisma.workSession.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ globalInDay: total }),
      }),
    );
  });

  it('restarts the day total at midnight when the last session is from another day', async () => {
    assignmentService.current.mockResolvedValue({ assignment });
    prisma.workSession.findFirst.mockResolvedValue({
      globalInDay: new Date('2026-11-20T23:00:00Z'),
    });
    prisma.workSession.create.mockResolvedValue(openSession);

    await service.start('employee');

    expect(prisma.workSession.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ globalInDay: dayStart }),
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
    assignmentService.current.mockResolvedValue({ assignment });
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
    prisma.workSession.findFirst.mockResolvedValue(openSession);

    await expect(service.current('employee')).resolves.toEqual({
      session: openSession,
    });
    expect(prisma.workSession.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'employee' },
        orderBy: expect.arrayContaining([
          { endedAt: { sort: 'desc', nulls: 'first' } },
        ]),
      }),
    );
  });

  it('closes a session using the current server time and adds its duration to the day total', async () => {
    const lateDeparture = new Date('2026-11-23T01:00:00Z');
    jest.setSystemTime(lateDeparture);
    prisma.workSession.findFirst.mockResolvedValue({
      startedAt,
      globalInDay: dayStart,
    });
    prisma.workSession.updateMany.mockResolvedValue({ count: 1 });
    prisma.workSession.findUnique.mockResolvedValue({
      ...openSession,
      endedAt: lateDeparture,
    });

    await expect(service.stop('employee', 'session')).resolves.toEqual({
      session: { ...openSession, endedAt: lateDeparture },
    });
    // 17 hours worked since the clock-in at 08:00 UTC.
    expect(prisma.workSession.updateMany).toHaveBeenCalledWith({
      where: { id: 'session', userId: 'employee', endedAt: null },
      data: {
        endedAt: lateDeparture,
        globalInDay: new Date(dayStart.getTime() + 17 * 3_600_000),
      },
    });
  });

  it('preserves the original end time on a retried departure', async () => {
    jest.setSystemTime(new Date('2026-11-23T08:00:00Z'));
    prisma.workSession.findFirst.mockResolvedValue(null);
    prisma.workSession.findUnique.mockResolvedValue(closedSession);

    await expect(service.stop('employee', 'session')).resolves.toEqual({
      session: closedSession,
    });
    // The session is already closed: neither the end time nor the total change.
    expect(prisma.workSession.updateMany).not.toHaveBeenCalled();
  });

  it('cannot close or read another employee’s session', async () => {
    prisma.workSession.findFirst.mockResolvedValue(null);
    prisma.workSession.findUnique.mockResolvedValue(null);

    await expect(service.stop('other', 'session')).rejects.toThrow(
      'work_session_not_found',
    );
    expect(prisma.workSession.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'session', userId: 'other', endedAt: null },
      }),
    );
    expect(prisma.workSession.updateMany).not.toHaveBeenCalled();
    expect(prisma.workSession.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'session', userId: 'other' },
      }),
    );
  });

  it('lists the sessions of the user that started in the period', async () => {
    const from = new Date('2026-11-22T00:00:00Z');
    const to = new Date('2026-11-23T00:00:00Z');
    prisma.workSession.findMany.mockResolvedValue([closedSession]);

    await expect(service.sessions('employee', from, to)).resolves.toEqual({
      sessions: [closedSession],
    });
    expect(prisma.workSession.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'employee', startedAt: { gte: from, lt: to } },
      }),
    );
  });
});
