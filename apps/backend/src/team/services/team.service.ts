import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { TeamAuthorizationService } from './team-authorization.service';
import { TeamMembersService } from './team-members.service';
import { TeamStatisticsService } from './team-statistics.service';
import {
  PartialSetTeamDto,
  QuerySetTeamDto,
  SetTeamDto,
} from '../dto/team.dto';
import { AvailableUsersQueryDto } from '../dto/team-actions.dto';
import { paginate } from '../../common/pagination/paginate';
import { OrganizationHierarchyService } from '../../organization/services/organization-hierarchy.service';
const relations = { manager: true, organization: true, members: true } as const;
const serializable = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};
@Injectable()
export class TeamService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: TeamAuthorizationService,
    private readonly members: TeamMembersService,
    private readonly statistics: TeamStatisticsService,
    private readonly hierarchy: OrganizationHierarchyService,
  ) {}

  /**
   * Return the team and organization IDs for provisioning a new user, given a team ID. Throws if the team does not exist.
   *
   * @param tx
   * @param teamId
   */
  async getProvisioningMembership(
    tx: Prisma.TransactionClient,
    teamId: string,
  ): Promise<{ teamId: string; organizationId: string }> {
    const team = await tx.team.findUniqueOrThrow({
      where: { id: teamId },
      select: { organizationId: true },
    });
    return { teamId, organizationId: team.organizationId };
  }

  /**
   * Create a new team with optional manager and members, after checking
   * authorization and validating the request. The operation is performed in a
   * single transaction to ensure consistency.
   *
   * @param dto
   * @param actor
   */
  create(dto: SetTeamDto, actor: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.authorization.assertCanCreate(dto.organizationId, actor, tx);

      if (dto.managerId && dto.memberIds?.includes(dto.managerId))
        throw new ConflictException('manager_cannot_be_member');

      if (dto.managerId)
        await tx.user.findUniqueOrThrow({ where: { id: dto.managerId } });

      const requestedIds = dto.memberIds ?? [];

      if (new Set(requestedIds).size !== requestedIds.length)
        throw new ConflictException('duplicate_member');

      const target = {
        id: '',
        organizationId: dto.organizationId,
        managerId: dto.managerId ?? null,
      };
      // Resolve source teams from stored memberships inside the same transaction.
      const users = await tx.user.findMany({
        where: { id: { in: requestedIds } },
        select: { id: true, teamId: true },
      });
      const groups = new Map<string | null, string[]>();
      for (const id of requestedIds) {
        const sourceTeamId = users.find((user) => user.id === id)?.teamId ?? null;
        const ids = groups.get(sourceTeamId) ?? [];
        ids.push(id);
        groups.set(sourceTeamId, ids);
      }
      for (const [sourceTeamId, ids] of groups)
        await this.members.validateAssignment(
          tx,
          target,
          ids,
          actor,
          sourceTeamId ?? undefined,
        );
      const team = await tx.team.create({
        data: {
          name: dto.name,
          organizationId: dto.organizationId,
          managerId: dto.managerId,
        },
      });
      await this.members.assignValidated(tx, team.id, requestedIds);
      return tx.team.findUniqueOrThrow({
        where: { id: team.id },
        include: relations,
      });
    }, serializable);
  }

  update(id: string, dto: PartialSetTeamDto, actor: string) {
    return this.prisma.$transaction(async (tx) => {
      const team = await tx.team.findUniqueOrThrow({ where: { id } });
      await this.authorization.assertCanUpdate(
        team,
        actor,
        dto.organizationId,
        tx,
      );
      return tx.team.update({
        where: { id },
        data: { name: dto.name, organizationId: dto.organizationId },
        include: relations,
      });
    }, serializable);
  }

  setManager(id: string, managerId: string | null, actor: string) {
    return this.prisma.$transaction(async (tx) => {
      const team = await tx.team.findUniqueOrThrow({ where: { id } });
      await this.authorization.assertCanChangeManager(team, actor, tx);
      if (managerId) {
        const user = await tx.user.findUniqueOrThrow({
          where: { id: managerId },
        });
        if (user.teamId === id)
          throw new ConflictException('manager_cannot_be_member');
      }
      return tx.team.update({
        where: { id },
        data: { managerId },
        include: relations,
      });
    }, serializable);
  }

  async findOne(id: string, actor: string) {
    const team = await this.prisma.team.findUniqueOrThrow({
      where: { id },
      include: relations,
    });
    await this.authorization.assertCanRead(team, actor);
    return team;
  }

  buildWhereClause(filters: QuerySetTeamDto): Prisma.TeamWhereInput {
    const where: Prisma.TeamWhereInput = {};

    // Search by name (case-insensitive) if provided
    if (filters.name)
      where.name = { contains: filters.name, mode: 'insensitive' };

    // Filter by organization ID if provided
    if (filters.organizationId) where.organizationId = filters.organizationId;

    // Filter by manager ID if provided
    if (filters.managerId) where.managerId = filters.managerId;

    // Search for teams that have a specific member ID if provided
    if (filters.memberId !== undefined) {
      where.members = { some: { id: filters.memberId } };
    }

    return where;
  }

  /**
   * Return the readable teams matching the filters, with their attendance
   * statistics. Global counts cover every user for admins (including users
   * without a team), or members of readable teams for managers, regardless of
   * the filters and the requested page.
   *
   * @param filters
   * @param actor
   */
  findAll(filters: QuerySetTeamDto, actor: string) {
    return this.prisma.$transaction(
      async (tx) => {
        const now = new Date();
        const scope = await this.authorization.getReadScope(actor, tx);
        const filtersWhere = this.buildWhereClause(filters);
        const where = Object.keys(scope).length
          ? { AND: [filtersWhere, scope] }
          : filtersWhere;
        const page = await paginate(filters, async (range) => {
          const teams = await tx.team.findMany({
            where,
            ...range,
            orderBy: [{ name: 'asc' }, { id: 'asc' }],
            include: relations,
          });
          const total = await tx.team.count({ where });
          const statistics = await this.statistics.getByTeam(
            tx,
            teams.map(({ id }) => id),
            now,
          );
          const groupingOrganizations =
            await this.hierarchy.getTeamGroupingOrganizations(
              teams.map(({ organizationId }) => organizationId),
              tx,
            );
          const items = teams.map((team) => ({
            ...team,
            groupingOrganization: groupingOrganizations.get(team.organizationId),
            ...statistics.get(team.id),
          }));
          return [items, total];
        }, { all: filters.all });
        // Only admins receive an unrestricted (empty) team read scope.
        const userScope: Prisma.UserWhereInput = Object.keys(scope).length
          ? { teamId: { not: null }, team: { is: scope } }
          : {};
        const workingNowCount = await this.statistics.countWorkingNow(
          tx,
          userScope,
        );
        const membersCount = await tx.user.count({ where: userScope });
        return { ...page, statistics: { workingNowCount, membersCount } };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  async findAvailableUsers(actor: string, { usage, teamId, organizationId }: AvailableUsersQueryDto) {
    if (teamId !== undefined && organizationId !== undefined)
      throw new BadRequestException('ambiguous_candidate_target');

    if (teamId === undefined) {
      if (usage !== 'member') throw new BadRequestException('team_id_required');
      return this.members.findUnassignedUsersForCreation(actor, organizationId);
    }

    if (usage !== 'manager')
      return this.members.findAvailableUsers(actor, teamId, usage);

    const team = await this.prisma.team.findUniqueOrThrow({
      where: { id: teamId },
    });
    await this.authorization.assertCanChangeManager(team, actor);
    return this.prisma.user.findMany({
      where: { OR: [{ teamId: null }, { teamId: { not: team.id } }] },
      select: { id: true, firstname: true, lastname: true, image: true },
      orderBy: [{ lastname: 'asc' }, { firstname: 'asc' }, { id: 'asc' }],
    });
  }

  delete(id: string, actor: string) {
    return this.prisma.$transaction(async (tx) => {
      const team = await tx.team.findUniqueOrThrow({ where: { id } });
      await this.authorization.assertCanDelete(team, actor, tx);
      if (await tx.user.count({ where: { teamId: id } }))
        throw new ConflictException('team_has_members');
      return tx.team.delete({ where: { id } });
    }, serializable);
  }
}
