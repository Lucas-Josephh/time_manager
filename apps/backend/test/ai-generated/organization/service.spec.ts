import { OrganizationHierarchyService } from '../../../src/organization/services/organization-hierarchy.service';
import { OrganizationAuthorizationService } from '../../../src/organization/services/organization-authorization.service';
import { AuthService } from '../../../src/auth/auth.service';
import { createTestAuthService } from '../../support/auth-service';
import { mockFindUniqueOrThrow } from '../../support/mock-find-unique-or-throw';
import { Test } from '@nestjs/testing';
import { OrganizationService } from '../../../src/organization/services/organization.service';
import { PrismaService } from '../../../src/prisma/prisma.service';

describe('OrganizationService', () => {
  let service: OrganizationService;
  const prisma = {
    $transaction: jest.fn(),
    user: { findUnique: jest.fn() },
    organization: {
      findMany: jest.fn(),
      count: jest.fn(),
      findUniqueOrThrow: mockFindUniqueOrThrow, findUnique: jest.fn(),
    },
  };
  const organization = {
    id: 'department-it',
    name: 'IT',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((callback) => callback(prisma));
    prisma.user.findUnique.mockResolvedValue({ isAdmin: true });
    prisma.organization.count.mockResolvedValue(0);
    const module = await Test.createTestingModule({
      providers: [OrganizationHierarchyService,
        OrganizationService,
        OrganizationAuthorizationService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuthService, useValue: createTestAuthService(prisma) },
      ],
    }).compile();
    service = module.get(OrganizationService);
  });

  describe('findAll', () => {
    it('restricts manageable organizations to managed roots and descendants', async () => {
      prisma.user.findUnique.mockResolvedValue({ isAdmin: false });
      prisma.organization.findMany
        .mockResolvedValueOnce([{ id: 'root', parentId: null }])
        .mockResolvedValueOnce([{ id: 'child', parentId: 'root' }])
        .mockResolvedValueOnce([])
        .mockResolvedValue([]);

      const result = await service.findAll({ manageable: true, all: true, name: 'IT' }, 'manager');
      expect(prisma.organization.findMany).toHaveBeenNthCalledWith(4, expect.objectContaining({
        where: { id: { in: ['root', 'child'] }, name: { contains: 'IT', mode: 'insensitive' } },
        skip: 0,
      }));
      expect(prisma.organization.count).toHaveBeenCalledWith({
        where: { id: { in: ['root', 'child'] }, name: { contains: 'IT', mode: 'insensitive' } },
      });
      expect(result.items).toEqual([]);
    });

    it('returns no manageable organizations for users without organization responsibilities', async () => {
      prisma.user.findUnique.mockResolvedValue({ isAdmin: false });
      prisma.organization.findMany.mockResolvedValue([]);
      await service.findAll({ manageable: true }, 'team-manager');
      expect(prisma.organization.count).toHaveBeenCalledWith({ where: { id: { in: [] } } });
    });

    it('keeps all organizations available to admins with the manageable filter', async () => {
      prisma.organization.findMany.mockResolvedValue([]);
      await service.findAll({ manageable: true }, 'admin');
      expect(prisma.organization.count).toHaveBeenCalledWith({ where: {} });
    });

    it('requests organizations ordered by name and returns their data', async () => {
      const organizations = [
        organization,
        { ...organization, id: 'department-sales', name: 'Sales' },
      ];
      prisma.organization.findMany.mockResolvedValueOnce(organizations).mockResolvedValue([]);
      prisma.organization.count.mockResolvedValue(2);

      await expect(service.findAll({}, 'admin')).resolves.toEqual({
        items: organizations.map(item => ({ ...item, preview: { teams: [], total: 0 } })),
        meta: { total: 2, page: 1, limit: 10, totalPages: 1, kpis: { totalTeams: 0, totalDepartments: 0, totalEmployees: 0 } },
      });
      expect(prisma.organization.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: {},
        skip: 0, take: 10,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
      }));
    });

    it('counts shared descendants for each page item and applies the same team scope to previews', async () => {
      const root = { id: 'root', parentId: null };
      const child = { id: 'child', parentId: root.id };
      const grandchild = { id: 'grandchild', parentId: child.id };
      const directTeam = { id: 'team-root', name: 'Support' };
      const descendantTeams = Array.from({ length: 5 }, (_, i) => ({
        id: `team-${i}`,
        name: `Administration ${i}`,
      }));
      prisma.user.findUnique.mockResolvedValue({ isAdmin: false });
      prisma.organization.findMany
        .mockResolvedValueOnce([child]) // Managed roots
        .mockResolvedValueOnce([grandchild])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([root, child]) // Page
        .mockResolvedValueOnce([child, grandchild])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([
          { ...child, teams: [], _count: { teams: 0 } },
          { ...grandchild, teams: descendantTeams, _count: { teams: 7 } },
          { ...root, teams: [directTeam], _count: { teams: 1 } },
        ])
        .mockResolvedValueOnce([
          { type: 'organization', _count: { teams: 1, users: 3 } },
          { type: 'department', _count: { teams: 7, users: 0 } },
        ]);
      prisma.organization.count.mockResolvedValue(2);

      const page = await service.findAll({}, 'manager');

      expect(page.items.map(({ id, preview }) => ({ id, preview }))).toEqual([
        { id: 'root', preview: { teams: [directTeam, ...descendantTeams.slice(0, 4)], total: 8 } },
        { id: 'child', preview: { teams: descendantTeams, total: 7 } },
      ]);
      expect(page.meta.kpis).toEqual({ totalTeams: 8, totalDepartments: 1, totalEmployees: 3 });
      const teamScope = { OR: [
        { organizationId: { in: ['child', 'grandchild'] } },
        { managerId: 'manager' },
      ] };
      expect(prisma.organization.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: { id: { in: ['root', 'child', 'grandchild'] } },
        select: expect.objectContaining({
          _count: { select: { teams: { where: teamScope } } },
          teams: {
            where: teamScope,
            orderBy: [{ name: 'asc' }, { id: 'asc' }],
            take: 5,
            select: { id: true, name: true },
          },
        }),
      }));
      expect(prisma.organization.findMany).toHaveBeenLastCalledWith({
        where: {},
        select: { type: true, _count: { select: { teams: { where: teamScope }, users: true } } },
      });
    });

    it('returns an empty list when no organizations exist', async () => {
      prisma.organization.findMany.mockResolvedValue([]);

      await expect(service.findAll({}, 'admin')).resolves.toEqual({ items: [], meta: { total: 0, page: 1, limit: 10, totalPages: 0, kpis: { totalTeams: 0, totalDepartments: 0, totalEmployees: 0 } } });
    });

    it('propagates database failures', async () => {
      const error = new Error('Database unavailable');
      prisma.organization.findMany.mockRejectedValue(error);

      await expect(service.findAll({}, 'admin')).rejects.toBe(error);
    });
  });

  describe('findOne', () => {
    it('returns the organization matching the requested identifier', async () => {
      prisma.organization.findUnique.mockResolvedValue(organization);
      prisma.organization.findMany.mockResolvedValue([]);

      await expect(service.findOne(organization.id, 'admin')).resolves.toEqual({
        ...organization,
        parents: [],
        preview: { teams: [], total: 0 },
        kpis: { totalTeams: 0, totalDepartments: 0, totalEmployees: 0 },
      });
      expect(prisma.organization.findUnique).toHaveBeenCalledWith(expect.objectContaining({
        where: { id: organization.id },
      }));
      expect(prisma.organization.findUnique).toHaveBeenCalledTimes(1);
    });

    it('propagates P2025 when the organization is missing', async () => {
      prisma.organization.findUnique.mockResolvedValue(null);

      const result = service.findOne('missing-organization', 'admin');

      await expect(result).rejects.toMatchObject({
        code: 'P2025',
      });
      expect(prisma.organization.findUnique).toHaveBeenCalledWith(expect.objectContaining({
        where: { id: 'missing-organization' },
      }));
      expect(prisma.organization.findMany).not.toHaveBeenCalled();
    });

    it('propagates database failures instead of reporting a missing organization', async () => {
      const error = new Error('Database unavailable');
      prisma.organization.findUnique.mockRejectedValue(error);

      await expect(service.findOne(organization.id, 'admin')).rejects.toBe(error);
    });
  });
});
