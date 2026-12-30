import request from 'supertest';
import { useTeamFixture } from './team.fixture';

describe('Team HTTP API: list', () => {
  const context = useTeamFixture();
  const { prisma, team, relations, envelope } = context;
  const listItem = { ...team, workingNowCount: 0, workedMinutesThisWeek: 0 };
  const statistics = { workingNowCount: 0, membersCount: 0 };
  it.each([
    [{}, {}],
    [
      { name: ' Support ' },
      { name: { contains: 'Support', mode: 'insensitive' } },
    ],
    [{ organizationId: ' dept ' }, { organizationId: 'dept' }],
    [{ managerId: ' manager ' }, { managerId: 'manager' }],
    [{ memberId: ' member ' }, { members: { some: { id: 'member' } } }],
    [
      {
        name: 'Support',
        organizationId: 'dept',
        managerId: 'manager',
        memberId: 'member',
      },
      {
        name: { contains: 'Support', mode: 'insensitive' },
        organizationId: 'dept',
        managerId: 'manager',
        members: { some: { id: 'member' } },
      },
    ],
  ])('lists teams using filters %#', async (query, where) => {
    await request(context.app.getHttpServer())
      .get('/api/team')
      .query(query)
      .expect(200)
      .expect(
        envelope('team_listed', {
          items: [listItem],
          meta: { total: 1, page: 1, limit: 10, totalPages: 1 },
          statistics,
        }),
      );
    expect(prisma.team.findMany).toHaveBeenCalledWith({
      where,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      skip: 0,
      take: 10,
      include: relations,
    });
  });

  it('returns an empty list', async () => {
    prisma.team.findMany.mockResolvedValue([]);
    prisma.team.count.mockResolvedValue(0);
    await request(context.app.getHttpServer())
      .get('/api/team')
      .expect(200)
      .expect(
        envelope('team_listed', {
          items: [],
          meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
          statistics,
        }),
      );
    expect(prisma.workSession.findMany).not.toHaveBeenCalled();
  });

  it('returns the statistics of each team and the global count', async () => {
    const now = Date.now();
    prisma.workSession.findMany.mockResolvedValue([
      { startedAt: new Date(now), endedAt: null, user: { teamId: team.id } },
    ]);
    prisma.workSession.count.mockResolvedValue(18);
    prisma.user.count.mockResolvedValue(30);
    const { body } = await request(context.app.getHttpServer())
      .get('/api/team')
      .expect(200);
    expect(body.data.items).toEqual([{ ...listItem, workingNowCount: 1 }]);
    expect(body.data.statistics).toEqual({ workingNowCount: 18, membersCount: 30 });
  });

  it('does not add statistics to the team detail', async () => {
    const { body } = await request(context.app.getHttpServer())
      .get(`/api/team/${team.id}`)
      .expect(200);
    expect(body.data).toEqual(team);
  });

  it.each([{}, { name: 'Support' }, { page: 4, limit: 1 }])(
    'counts every company user for an admin with query %j',
    async (query) => {
      prisma.user.count.mockResolvedValue(30);
      const { body } = await request(context.app.getHttpServer())
        .get('/api/team')
        .query(query)
        .expect(200);
      expect(body.data.statistics.membersCount).toBe(30);
      expect(prisma.workSession.count).toHaveBeenCalledWith({
        where: {
          endedAt: null,
          cancelledAt: null,
          user: {},
        },
      });
      expect(prisma.user.count).toHaveBeenCalledWith({
        where: {},
      });
    },
  );

  it.each([
    { name: ' ' },
    { unexpected: 'value' },
    { memberId: ['a', 'b'] },
    { organizationId: ' ' },
    { managerId: ' ' },
    { memberId: ' ' },
  ])('rejects invalid query %j', async (query) => {
    await request(context.app.getHttpServer())
      .get('/api/team')
      .query(query)
      .expect(400);
    expect(prisma.team.findMany).not.toHaveBeenCalled();
  });
});
