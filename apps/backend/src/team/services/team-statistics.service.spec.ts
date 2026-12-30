import { Prisma } from '../../generated/prisma/client';
import { TeamStatisticsService } from './team-statistics.service';

describe('TeamStatisticsService', () => {
  const service = new TeamStatisticsService();
  const workSession = { findMany: jest.fn(), count: jest.fn() };
  const tx = { workSession } as unknown as Prisma.TransactionClient;
  // Wednesday 11:00 in Paris; the week started on Sunday at 23:00 UTC.
  const now = new Date('2026-12-23T10:00:00Z');
  const session = (teamId: string, startedAt: string, endedAt?: string) => ({
    startedAt: new Date(startedAt),
    endedAt: endedAt ? new Date(endedAt) : null,
    user: { teamId },
  });

  beforeEach(() => jest.resetAllMocks());

  it('adds up finished and open sessions separately for each team', async () => {
    workSession.findMany.mockResolvedValue([
      session('a', '2026-12-22T08:00:00Z', '2026-12-22T10:00:00Z'),
      session('a', '2026-12-23T09:30:00Z'),
      session('b', '2026-12-22T08:00:00Z', '2026-12-22T08:45:00Z'),
    ]);
    const result = await service.getByTeam(tx, ['a', 'b', 'empty'], now);
    expect(Object.fromEntries(result)).toEqual({
      a: { workingNowCount: 1, workedMinutesThisWeek: 150 },
      b: { workingNowCount: 0, workedMinutesThisWeek: 45 },
      empty: { workingNowCount: 0, workedMinutesThisWeek: 0 },
    });
  });

  it('only counts time since Monday for sessions started before', async () => {
    workSession.findMany.mockResolvedValue([
      session('a', '2026-12-20T20:00:00Z', '2026-12-21T00:00:00Z'),
    ]);
    const result = await service.getByTeam(tx, ['a'], now);
    expect(result.get('a')?.workedMinutesThisWeek).toBe(60);
  });

  it('rounds the team total down, not each session', async () => {
    workSession.findMany.mockResolvedValue([
      session('a', '2026-12-22T08:00:00Z', '2026-12-22T08:00:40Z'),
      session('a', '2026-12-22T09:00:00Z', '2026-12-22T09:00:40Z'),
    ]);
    const result = await service.getByTeam(tx, ['a'], now);
    expect(result.get('a')?.workedMinutesThisWeek).toBe(1);
  });

  it('only reads open sessions and those ended this week, not the cancelled ones', async () => {
    workSession.findMany.mockResolvedValue([]);
    await service.getByTeam(tx, ['a'], now);
    expect(workSession.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          cancelledAt: null,
          user: { teamId: { in: ['a'] } },
          OR: [
            { endedAt: null },
            { endedAt: { gt: new Date('2026-12-20T23:00:00Z') } },
          ],
        },
      }),
    );
  });

  it.each([
    {},
    { teamId: { not: null }, team: { is: { managerId: 'manager' } } },
  ])('counts only open non-cancelled sessions within user scope %j', async (userScope) => {
    workSession.count.mockResolvedValue(3);

    await expect(service.countWorkingNow(tx, userScope)).resolves.toBe(3);
    expect(workSession.count).toHaveBeenCalledWith({
      where: { endedAt: null, cancelledAt: null, user: userScope },
    });
  });
});
