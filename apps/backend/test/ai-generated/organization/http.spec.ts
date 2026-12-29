import { mockFindUniqueOrThrow } from '../../support/mock-find-unique-or-throw';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createHttpTestApp } from '../support/http-test-app';

describe('Organization HTTP API', () => {
  let app: INestApplication;
  const prisma = { user: { findUniqueOrThrow: mockFindUniqueOrThrow, findUnique: jest.fn() }, $transaction: async (callback: (tx: object) => unknown) => typeof callback === 'function' ? callback(prisma) : Promise.all(callback), organization: { count: jest.fn(), findMany: jest.fn(), findUniqueOrThrow: mockFindUniqueOrThrow, findUnique: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn() } };
  const organization = { id: 'department-it', name: 'IT', type: 'department' };

  beforeAll(async () => {
    app = await createHttpTestApp(prisma);
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(() => {
    jest.resetAllMocks();
    prisma.organization.count.mockResolvedValue(0);
    prisma.user.findUnique.mockResolvedValue({ isAdmin: true });
    prisma.organization.findUnique.mockResolvedValue(organization);
  });

  it('lists organizations and removes undeclared fields', async () => {
    const root = { ...organization, parentId: null };
    prisma.organization.count.mockResolvedValue(1);
    prisma.organization.findMany
      .mockResolvedValueOnce([{ ...root, parent: null, manager: null, children: [], internal: 'private' }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ ...root, teams: [], _count: { teams: 0 } }])
      .mockResolvedValue([]);
    await request(app.getHttpServer())
      .get('/api/organizations')
      .expect(200)
      .expect({
        success: true,
        message: 'request_successful',
        data: {
          items: [{ ...root, parent: null, manager: null, children: [], preview: { teams: [], total: 0 } }],
          meta: { total: 1, page: 1, limit: 10, totalPages: 1, kpis: { totalTeams: 0, totalDepartments: 0, totalEmployees: 0 } },
        },
      });
    expect(prisma.organization.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {},
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
      skip: 0, take: 10,
    }));
  });

  it('trims the name search and combines it with the other filters', async () => {
    prisma.organization.findMany.mockResolvedValue([]);
    await request(app.getHttpServer())
      .get('/api/organizations?name=%20TeCh%20&parentId=root&managerId=%20manager%20&type=department')
      .expect(200);
    expect(prisma.organization.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        name: { contains: 'TeCh', mode: 'insensitive' },
        parentId: 'root',
        managerId: 'manager',
        type: 'department',
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      skip: 0, take: 10,
    }));
  });

  it('returns every organization on one page with all=true', async () => {
    prisma.organization.findMany.mockResolvedValue([]);
    prisma.organization.count.mockResolvedValue(0);
    await request(app.getHttpServer())
      .get('/api/organizations?all=true&page=3&limit=5')
      .expect(200);
    const [query] = prisma.organization.findMany.mock.calls[0];
    expect(query).toEqual(expect.objectContaining({ skip: 0 }));
    expect(query.take).toBeUndefined();
  });

  it('rejects a non-boolean all flag', async () => {
    await request(app.getHttpServer())
      .get('/api/organizations?all=maybe')
      .expect(400);
  });

  it('returns an empty list', async () => {
    prisma.organization.findMany.mockResolvedValue([]);
    await request(app.getHttpServer())
      .get('/api/organizations')
      .expect(200)
      .expect({ success: true, message: 'request_successful', data: { items: [], meta: { total: 0, page: 1, limit: 10, totalPages: 0, kpis: { totalTeams: 0, totalDepartments: 0, totalEmployees: 0 } } } });
    expect(prisma.organization.findMany).toHaveBeenCalledTimes(1);
  });

  it('looks up and serializes the organization details', async () => {
    const root = { id: 'root', name: 'Root', type: 'organization', parentId: null };
    const parent = { id: 'parent', name: 'Parent', type: 'department', parentId: root.id };
    const manager = { id: 'manager', firstname: 'Alice', lastname: 'Martin' };
    const child = { id: 'child', name: 'Child', type: 'department', parentId: organization.id };
    const grandchild = { id: 'grandchild', parentId: child.id };
    const team = { id: 'team-support', name: 'Support' };
    const descendantTeam = { id: 'team-admin', name: 'Administration' };
    const details = {
      ...organization,
      parentId: parent.id,
      managerId: manager.id,
      createdAt: '2026-10-14T12:00:00.000Z',
      updatedAt: '2026-10-15T12:00:00.000Z',
    };
    prisma.organization.findUnique.mockResolvedValueOnce({
      ...details,
      manager: { ...manager, email: 'private@example.test' },
      parent: { ...parent, managerId: 'private' },
      children: [{ ...child, children: [grandchild] }],
      internal: 'private',
    }).mockResolvedValueOnce({ ...root, managerId: 'private' });
    prisma.organization.findMany
      .mockResolvedValueOnce([child])
      .mockResolvedValueOnce([grandchild])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { ...child, teams: [], _count: { teams: 0 } },
        { ...grandchild, teams: [descendantTeam], _count: { teams: 4 } },
        { ...details, teams: [team], _count: { teams: 1 } },
      ])
      .mockResolvedValueOnce([
        { type: 'department', _count: { teams: 1, users: 2 } },
        { type: 'department', _count: { teams: 0, users: 1 } },
        { type: 'department', _count: { teams: 4, users: 3 } },
      ]);
    await request(app.getHttpServer())
      .get(`/api/organizations/${organization.id}`)
      .expect(200)
      .expect({
        success: true,
        message: 'request_successful',
        data: {
          ...details, manager, parent, parents: [parent, root], children: [child],
          preview: { teams: [team, descendantTeam], total: 5 },
          kpis: { totalTeams: 5, totalDepartments: 2, totalEmployees: 6 },
        },
      });
    expect(prisma.organization.findUnique).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: organization.id },
    }));
    expect(prisma.organization.findUnique).toHaveBeenNthCalledWith(2, expect.objectContaining({
      where: { id: root.id },
    }));
    expect(prisma.organization.findMany).toHaveBeenLastCalledWith(expect.objectContaining({
      where: { id: { in: [organization.id, child.id, grandchild.id] } },
    }));
  });

  it('returns a standard 404 for an absent organization', async () => {
    prisma.organization.findUnique.mockResolvedValue(null);
    await request(app.getHttpServer())
      .get('/api/organizations/missing')
      .expect(404)
      .expect({ success: false, message: 'not_found', data: {} });
  });

  it.each(['list', 'detail'])('hides database errors on %s', async (route) => {
    prisma.organization[
      route === 'list' ? 'findMany' : 'findUnique'
    ].mockRejectedValue(new Error('private database credentials'));
    await request(app.getHttpServer())
      .get(
        route === 'list'
          ? '/api/organizations'
          : `/api/organizations/${organization.id}`,
      )
      .expect(500)
      .expect({ success: false, message: 'internal_server_error', data: {} });
  });
  it('creates an organization with the documented envelope', async () => {
    prisma.organization.create.mockResolvedValue(organization);
    await request(app.getHttpServer()).post('/api/organizations')
      .send({ name: ' IT ', type: 'department' }).expect(201)
      .expect({ success: true, message: 'organization_created', data: organization });
    expect(prisma.organization.create).toHaveBeenCalledWith({ data: { name: 'IT', type: 'department' } });
  });

  it.each([null, 'division'])('rejects an invalid type before writing: %p', async (type) => {
    await request(app.getHttpServer())
      .post('/api/organizations')
      .send({ name: 'IT', type })
      .expect(400);
    expect(prisma.organization.create).not.toHaveBeenCalled();
  });

  it('allows changing the organization type', async () => {
    prisma.organization.update.mockResolvedValue({ ...organization, type: 'organization' });
    const response = await request(app.getHttpServer())
      .patch(`/api/organizations/${organization.id}`)
      .send({ type: 'organization' })
      .expect(200);

    expect(response.body.data.type).toBe('organization');
    expect(prisma.organization.update).toHaveBeenCalledWith({
      where: { id: organization.id },
      data: { type: 'organization' },
    });
  });

  it('rejects an empty name before writing', async () => {
    await request(app.getHttpServer()).post('/api/organizations').send({ name: '  ' }).expect(400);
    expect(prisma.organization.create).not.toHaveBeenCalled();
  });

  it('rejects a null name in a partial update', async () => {
    await request(app.getHttpServer()).patch('/api/organizations/a').send({ name: null }).expect(400);
    expect(prisma.organization.update).not.toHaveBeenCalled();
  });

  it('deletes an organization', async () => {
    prisma.organization.delete.mockResolvedValue(organization);
    await request(app.getHttpServer()).delete(`/api/organizations/${organization.id}`).expect(200)
      .expect({ success: true, message: 'organization_deleted', data: organization });
  });

  it('updates an organization and preserves omitted fields', async () => {
    prisma.organization.findUnique.mockResolvedValue(organization);
    prisma.organization.update.mockResolvedValue({ ...organization, name: 'Engineering' });
    await request(app.getHttpServer()).patch(`/api/organizations/${organization.id}`)
      .send({ name: 'Engineering' }).expect(200)
      .expect({ success: true, message: 'organization_updated', data: { ...organization, name: 'Engineering' } });
    expect(prisma.organization.update).toHaveBeenCalledWith({ where: { id: organization.id }, data: { name: 'Engineering' } });
  });

});
