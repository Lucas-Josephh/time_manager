import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createHttpTestApp } from './ai-generated/support/http-test-app';

type Row = Record<string, unknown>;
type Organization = Row & {
  id: string;
  name: string;
  type: string;
  parentId: string | null;
  managerId: string | null;
};
type Team = Row & {
  id: string;
  name: string;
  organizationId: string;
  managerId: string | null;
};
type User = Row & {
  id: string;
  firstname: string;
  lastname: string;
  image: string | null;
  teamId: string | null;
  isAdmin: boolean;
};

describe('Team sections pagination', () => {
  let app: INestApplication;
  let actor = 'admin';
  let organizations: Organization[];
  let teams: Team[];
  let users: User[];

  function matches(row: Row, where: Row = {}): boolean {
    return Object.entries(where).every(([key, condition]) => {
      if (key === 'AND')
        return (condition as Row[]).every((part) => matches(row, part));
      if (key === 'OR')
        return (condition as Row[]).some((part) => matches(row, part));
      if (key === 'team') {
        const team = teams.find((item) => item.id === row.teamId);
        return !!team && matches(team, (condition as { is: Row }).is);
      }
      if (condition && typeof condition === 'object') {
        const rule = condition as { in?: unknown[]; not?: unknown };
        if (rule.in) return rule.in.includes(row[key]);
        if ('not' in rule) return row[key] !== rule.not;
      }
      return row[key] === condition;
    });
  }

  const prisma = {
    organization: {
      findUnique: jest.fn(
        async ({ where }) =>
          organizations.find((item) => matches(item, where)) ?? null,
      ),
      findMany: jest.fn(async ({ where }) =>
        organizations.filter((item) => matches(item, where)),
      ),
    },
    team: {
      groupBy: jest.fn(async ({ where }) => {
        const counts = new Map<string, number>();
        teams
          .filter((team) => matches(team, where))
          .forEach((team) => {
            counts.set(
              team.organizationId,
              (counts.get(team.organizationId) ?? 0) + 1,
            );
          });
        return [...counts].map(([organizationId, count]) => ({
          organizationId,
          _count: { _all: count },
        }));
      }),
      findMany: jest.fn(async ({ where, skip = 0, take, select }) => {
        const items = teams
          .filter((team) => matches(team, where))
          .sort(
            (left, right) =>
              left.name.localeCompare(right.name) ||
              left.id.localeCompare(right.id),
          )
          .slice(skip, take === undefined ? undefined : skip + take);
        if (!select?.members) return items;
        return items.map((team) => {
          const members = users.filter((user) => user.teamId === team.id);
          return {
            ...team,
            organization: organizations.find(
              (item) => item.id === team.organizationId,
            ),
            manager: null,
            members: members.slice(0, select.members.take),
            _count: { members: members.length },
          };
        });
      }),
    },
    user: {
      findUnique: jest.fn(
        async ({ where }) => users.find((item) => matches(item, where)) ?? null,
      ),
      count: jest.fn(
        async ({ where }) =>
          users.filter((user) => matches(user, where)).length,
      ),
    },
    workSession: {
      findMany: jest.fn(async () => []),
      count: jest.fn(async () => 0),
    },
    $transaction: jest.fn(
      async (callback: (tx: unknown) => unknown): Promise<unknown> =>
        callback(prisma),
    ),
  };

  beforeAll(async () => {
    app = await createHttpTestApp(prisma, async () => ({
      user: { id: actor },
    }));
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(() => {
    jest.clearAllMocks();
    actor = 'admin';
    organizations = [
      {
        id: 'company',
        name: 'Company',
        type: 'organization',
        parentId: null,
        managerId: 'org-manager',
      },
      ...Array.from({ length: 7 }, (_, index) => ({
        id: `section-${index}`,
        name: `Section ${index}`,
        type: index === 6 ? 'organization' : 'department',
        parentId: 'company',
        managerId: null,
      })),
      {
        id: 'product',
        name: 'Product',
        type: 'organization',
        parentId: 'section-0',
        managerId: null,
      },
    ];
    teams = Array.from({ length: 42 }, (_, index) => ({
      id: `team-${index}`,
      name: `Team ${String(index).padStart(2, '0')}`,
      organizationId:
        index === 5 ? 'product' : `section-${Math.floor(index / 6)}`,
      managerId: index === 0 || index === 36 ? 'team-manager' : null,
    }));
    users = [
      {
        id: 'admin',
        firstname: 'Admin',
        lastname: 'User',
        image: null,
        teamId: null,
        isAdmin: true,
      },
      {
        id: 'org-manager',
        firstname: 'Org',
        lastname: 'Manager',
        image: null,
        teamId: null,
        isAdmin: false,
      },
      {
        id: 'team-manager',
        firstname: 'Team',
        lastname: 'Manager',
        image: null,
        teamId: null,
        isAdmin: false,
      },
      ...teams.flatMap((team) =>
        Array.from({ length: 8 }, (_, index) => ({
          id: `${team.id}-member-${index}`,
          firstname: 'Member',
          lastname: `${index}`,
          image: 'avatar.png',
          teamId: team.id,
          isAdmin: false,
        })),
      ),
    ];
  });

  it('loads five sections with four lightweight cards each and global totals', async () => {
    const { body } = await request(app.getHttpServer())
      .get('/api/team/groups')
      .expect(200);
    expect(body.data.meta).toEqual({
      total: 7,
      page: 1,
      limit: 5,
      totalPages: 2,
    });
    expect(
      body.data.items.map(
        (group: { organization: { id: string } }) => group.organization.id,
      ),
    ).toEqual([
      'section-0',
      'section-1',
      'section-2',
      'section-3',
      'section-4',
    ]);
    for (const group of body.data.items) {
      expect(group.teams.meta).toEqual({
        total: 6,
        page: 1,
        limit: 4,
        totalPages: 2,
      });
      expect(group.teams.items).toHaveLength(4);
      for (const team of group.teams.items) {
        expect(team.membersCount).toBe(8);
        expect(team.members).toHaveLength(5);
        expect(team.members[0].image).toBe('avatar.png');
        expect(team.members[0].isAdmin).toBeUndefined();
        expect(team._count).toBeUndefined();
      }
    }
    expect(body.data.statistics).toEqual({
      teamCount: 42,
      departmentCount: 6,
      employeesCount: 336,
      membersCount: 339,
      workingNowCount: 0,
    });
    const cardQueries = prisma.team.findMany.mock.calls
      .map(([query]) => query)
      .filter((query) => query.select?.members);
    expect(cardQueries).toHaveLength(5);
    cardQueries.forEach((query) => {
      expect(query.take).toBe(4);
      expect(query.select.members.take).toBe(5);
    });
  });

  it('loads the last sections without duplicates and keeps the same global totals', async () => {
    const first = await request(app.getHttpServer())
      .get('/api/team/groups')
      .expect(200);
    const second = await request(app.getHttpServer())
      .get('/api/team/groups?page=2')
      .expect(200);
    expect(
      second.body.data.items.map(
        (group: { organization: { id: string } }) => group.organization.id,
      ),
    ).toEqual(['section-5', 'section-6']);
    expect(second.body.data.items[1].organization.type).toBe('organization');
    expect(second.body.data.statistics).toEqual(first.body.data.statistics);
    const beyond = await request(app.getHttpServer())
      .get('/api/team/groups?page=3')
      .expect(200);
    expect(beyond.body.data.items).toEqual([]);
    expect(beyond.body.data.meta.total).toBe(7);
  });

  it('loads the next teams using department ancestors, including indirect attachments', async () => {
    const { body } = await request(app.getHttpServer())
      .get('/api/team/groups/section-0/teams?page=2')
      .expect(200);
    expect(body.data.items.map((team: { id: string }) => team.id)).toEqual([
      'team-4',
      'team-5',
    ]);
    expect(body.data.items[1].organization.id).toBe('product');
    expect(body.data.meta).toEqual({
      total: 6,
      page: 2,
      limit: 4,
      totalPages: 2,
    });
    const beyond = await request(app.getHttpServer())
      .get('/api/team/groups/section-0/teams?page=3')
      .expect(200);
    expect(beyond.body.data.items).toEqual([]);
    await request(app.getHttpServer())
      .get('/api/team/groups/product/teams')
      .expect(404);
  });

  it('keeps teams under a nested department separate from its parent department', async () => {
    organizations.push({
      id: 'inner',
      name: 'Inner',
      type: 'department',
      parentId: 'section-0',
      managerId: null,
    });
    teams[5].organizationId = 'inner';
    const outer = await request(app.getHttpServer())
      .get('/api/team/groups/section-0/teams?page=2')
      .expect(200);
    expect(
      outer.body.data.items.map((team: { id: string }) => team.id),
    ).toEqual(['team-4']);
    const inner = await request(app.getHttpServer())
      .get('/api/team/groups/inner/teams')
      .expect(200);
    expect(
      inner.body.data.items.map((team: { id: string }) => team.id),
    ).toEqual(['team-5']);
  });

  it('limits groups, teams and global totals to readable teams for a team manager', async () => {
    actor = 'team-manager';
    const { body } = await request(app.getHttpServer())
      .get('/api/team/groups')
      .expect(200);
    expect(body.data.meta.total).toBe(2);
    expect(
      body.data.items.flatMap((group: { teams: { items: { id: string }[] } }) =>
        group.teams.items.map((team) => team.id),
      ),
    ).toEqual(['team-0', 'team-36']);
    expect(body.data.statistics).toEqual({
      teamCount: 2,
      departmentCount: 1,
      employeesCount: 16,
      membersCount: 16,
      workingNowCount: 0,
    });
    await request(app.getHttpServer())
      .get('/api/team/groups/section-1/teams')
      .expect(404);
    const own = await request(app.getHttpServer())
      .get('/api/team/groups/section-0/teams')
      .expect(200);
    expect(own.body.data.items).toHaveLength(1);
  });

  it('preserves inherited organization manager access', async () => {
    actor = 'org-manager';
    const { body } = await request(app.getHttpServer())
      .get('/api/team/groups?page=2')
      .expect(200);
    expect(body.data.meta.total).toBe(7);
    expect(body.data.statistics.teamCount).toBe(42);
    expect(body.data.statistics.membersCount).toBe(336);
  });

  it('refuses simple employees and unknown sections', async () => {
    await request(app.getHttpServer())
      .get('/api/team/groups/unknown/teams')
      .expect(404);
    actor = 'team-0-member-0';
    await request(app.getHttpServer()).get('/api/team/groups').expect(403);
    await request(app.getHttpServer())
      .get('/api/team/groups/section-0/teams')
      .expect(403);
  });

  it.each([
    '/api/team/groups?limit=6',
    '/api/team/groups?page=0',
    '/api/team/groups?all=true',
    '/api/team/groups/section-0/teams?limit=5',
    '/api/team/groups/section-0/teams?page=invalid',
  ])('validates pagination on %s', async (url) => {
    await request(app.getHttpServer()).get(url).expect(400);
    expect(prisma.team.groupBy).not.toHaveBeenCalled();
  });

  it('returns an empty page and zero team totals when no teams exist', async () => {
    teams = [];
    const { body } = await request(app.getHttpServer())
      .get('/api/team/groups')
      .expect(200);
    expect(body.data.items).toEqual([]);
    expect(body.data.meta).toEqual({
      total: 0,
      page: 1,
      limit: 5,
      totalPages: 0,
    });
    expect(body.data.statistics.teamCount).toBe(0);
    expect(body.data.statistics.departmentCount).toBe(0);
    expect(body.data.statistics.employeesCount).toBe(0);
  });
});
