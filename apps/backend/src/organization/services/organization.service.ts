import {
  OrganizationAuthorizationService,
  readableTeamsWhere,
} from './organization-authorization.service';
import { paginate } from '../../common/pagination/paginate';
import { ValidationException } from '../../common/validation/validation.exception';
import { OrganizationHierarchyService } from './organization-hierarchy.service';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { OrganizationType } from '../../generated/prisma/enums';
import { Prisma } from '../../generated/prisma/client';
import {
  ORGANIZATION_TEAM_PREVIEW_LIMIT,
  type OrganizationDetailViewDto,
  OrganizationDto,
  type OrganizationListItemDto,
  type OrganizationListKpisDto,
  type OrganizationPreviewDto,
  PartialOrganizationDto,
  QueryOrganizationListDto,
} from '../dto/organization.dto';

const organizationSummarySelect = {
  id: true,
  name: true,
  type: true,
  parentId: true,
} as const satisfies Prisma.OrganizationSelect;

const organizationWithRelationsSelect = {
  ...organizationSummarySelect,
  manager: { select: { id: true, firstname: true, lastname: true } },
  parent: { select: organizationSummarySelect },
  children: {
    select: organizationSummarySelect,
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  },
} as const satisfies Prisma.OrganizationSelect;

@Injectable()
export class OrganizationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: OrganizationAuthorizationService,
    private readonly hierarchy: OrganizationHierarchyService,
  ) {}

  /**
   * Create a new organization with the provided data transfer object (DTO).
   *
   * @param dto
   * @param actor
   */
  create(dto: OrganizationDto, actor: string) {
    return this.prisma.$transaction(
      async (tx) => {
        await this.authorization.assertCanCreate(
          dto.parentId ?? null,
          actor,
          tx,
        );
        return tx.organization.create({ data: dto });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  /**
   * Return a paginated list of organizations based on the provided filters,
   * or all of them on one page when `filters.all` is set.
   * The results are ordered by name and id in ascending order.
   *
   * @param filters
   * @param actor
   */
  findAll(filters: QueryOrganizationListDto, actor: string) {
    const where: Prisma.OrganizationWhereInput = {};
    if (filters.name) {
      where.name = { contains: filters.name, mode: 'insensitive' };
    }
    if (filters.type) {
      where.type = filters.type;
    }
    if (filters.parentId) where.parentId = filters.parentId;
    if (filters.managerId) where.managerId = filters.managerId;

    return this.prisma.$transaction(
      async (tx) => {
        const scope = await this.authorization.getManagedOrganizationScope(
          actor,
          tx,
        );
        if (filters.manageable && scope !== null) {
          where.id = { in: scope };
        }
        const teamWhere = readableTeamsWhere(actor, scope);
        const page = await paginate<OrganizationListItemDto>(
          filters,
          async (range) => {
            const organizations = await tx.organization.findMany({
              where,
              ...range,
              orderBy: [{ name: 'asc' }, { id: 'asc' }],
              select: organizationWithRelationsSelect,
            });
            const total = await tx.organization.count({ where });
            if (organizations.length === 0) return [[], total];

            const subtree = await this.hierarchy.getOrganizationsWithChildren(
              organizations,
              tx,
            );
            const previews = await this.buildTeamPreviews(
              tx,
              organizations,
              subtree.map(({ id }) => id),
              teamWhere,
            );
            const items = organizations.map((organization, index) => ({
              ...organization,
              preview: previews[index],
            }));
            return [items, total];
          },
          { all: filters.all },
        );
        const kpis = page.meta.total
          ? await this.getListingKpis(tx, where, teamWhere)
          : { totalTeams: 0, totalDepartments: 0, totalEmployees: 0 };
        return { ...page, meta: { ...page.meta, kpis } };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  private async getListingKpis(
    tx: Prisma.TransactionClient,
    where: Prisma.OrganizationWhereInput,
    teamWhere: Prisma.TeamWhereInput,
  ): Promise<OrganizationListKpisDto> {
    let scope: Prisma.OrganizationWhereInput = {};
    if (Object.keys(where).length > 0) {
      const matches = await tx.organization.findMany({
        where,
        select: { id: true, parentId: true },
      });
      const subtree = await this.hierarchy.getOrganizationsWithChildren(
        matches,
        tx,
      );
      scope = { id: { in: subtree.map(({ id }) => id) } };
    }
    return this.getKpis(tx, scope, teamWhere);
  }

  private async getKpis(
    tx: Prisma.TransactionClient,
    scope: Prisma.OrganizationWhereInput,
    teamWhere: Prisma.TeamWhereInput,
  ): Promise<OrganizationListKpisDto> {
    const organizations = await tx.organization.findMany({
      where: scope,
      select: {
        type: true,
        _count: { select: { teams: { where: teamWhere }, users: true } },
      },
    });

    const kpis = { totalTeams: 0, totalDepartments: 0, totalEmployees: 0 };
    for (const { type, _count } of organizations) {
      kpis.totalTeams += _count.teams;
      kpis.totalEmployees += _count.users;
      if (type === OrganizationType.department && _count.teams > 0) {
        kpis.totalDepartments += 1;
      }
    }
    return kpis;
  }

  private async buildTeamPreviews(
    tx: Prisma.TransactionClient,
    roots: Pick<OrganizationListItemDto, 'id'>[],
    subtreeIds: string[],
    teamWhere: Prisma.TeamWhereInput,
  ): Promise<OrganizationPreviewDto[]> {
    const organizations = await tx.organization.findMany({
      where: { id: { in: subtreeIds } },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        parentId: true,
        teams: {
          where: teamWhere,
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
          take: ORGANIZATION_TEAM_PREVIEW_LIMIT,
          select: { id: true, name: true },
        },
        _count: { select: { teams: { where: teamWhere } } },
      },
    });

    const byId = new Map(
      organizations.map((organization) => [organization.id, organization]),
    );
    const childrenByParent = new Map<string | null, typeof organizations>();
    for (const organization of organizations) {
      const siblings = childrenByParent.get(organization.parentId) ?? [];
      siblings.push(organization);
      childrenByParent.set(organization.parentId, siblings);
    }

    return roots.map(({ id }) => {
      const root = byId.get(id);
      const teams = [...(root?.teams ?? [])];
      let total = root?._count.teams ?? 0;
      const visited = new Set([id]);
      const children = [...(childrenByParent.get(id) ?? [])];
      // Visit nearer descendants before deeper ones.
      for (let index = 0; index < children.length; index += 1) {
        const child = children[index];
        if (visited.has(child.id)) continue;
        visited.add(child.id);
        total += child._count.teams;
        teams.push(
          ...child.teams.slice(
            0,
            ORGANIZATION_TEAM_PREVIEW_LIMIT - teams.length,
          ),
        );
        children.push(...(childrenByParent.get(child.id) ?? []));
      }
      return { teams, total };
    });
  }

  /**
   * Return the organization and the team and employee KPIs for its subtree.
   *
   * @param id
   * @param actor
   */
  findOne(id: string, actor: string): Promise<OrganizationDetailViewDto> {
    return this.prisma.$transaction(
      async (tx) => {
        const organization = await tx.organization.findUniqueOrThrow({
          where: { id },
          select: {
            ...organizationWithRelationsSelect,
            managerId: true,
            createdAt: true,
            updatedAt: true,
          },
        });
        const managed = await this.authorization.getManagedOrganizationScope(
          actor,
          tx,
        );
        const teamWhere = readableTeamsWhere(actor, managed);
        const subtree = await this.hierarchy.getOrganizationsWithChildren(
          [organization],
          tx,
        );
        const subtreeIds = subtree.map((node) => node.id);
        const [preview] = await this.buildTeamPreviews(
          tx,
          [organization],
          subtreeIds,
          teamWhere,
        );
        const kpis = await this.getKpis(
          tx,
          { id: { in: subtreeIds } },
          teamWhere,
        );
        const parents = await this.hierarchy.getParentSummaries(
          id,
          organization.parent,
          tx,
        );
        return { ...organization, parents, preview, kpis };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  /**
   * Update an existing organization with the provided data transfer object (DTO).
   *
   * @param id
   * @param dto
   * @param actor
   */
  update(id: string, dto: PartialOrganizationDto, actor: string) {
    // Serializable isolation prevents concurrent re-parenting from creating a cycle.
    return this.prisma.$transaction(
      async (tx) => {
        const organization = await tx.organization.findUniqueOrThrow({
          where: { id },
          select: { id: true, parentId: true },
        });

        await this.authorization.assertCanUpdate(
          organization,
          dto.parentId,
          actor,
          tx,
        );

        const result = await this.hierarchy.validateOrganizationHierarchy(
          id,
          dto.parentId,
          tx,
        );

        if (result === 'cycle')
          throw ValidationException.forField('parentId', 'organization_cycle');

        if (result === 'missing')
          throw ValidationException.forField('parentId', 'reference_not_found');

        return tx.organization.update({ where: { id }, data: dto });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  /**
   * Delete an organization by its unique identifier.
   *
   * @param id
   * @param actor
   */
  delete(id: string, actor: string) {
    return this.prisma.$transaction(
      async (tx) => {
        const organization = await tx.organization.findUniqueOrThrow({
          where: { id },
          select: { id: true },
        });
        await this.authorization.assertCanDelete(organization, actor, tx);
        return tx.organization.delete({ where: { id } });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }
}
