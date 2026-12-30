import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { OrganizationHierarchyService } from '../../organization/services/organization-hierarchy.service';
import { OrganizationSummaryDto } from '../../organization/dto/organization.dto';
import { paginate } from '../../common/pagination/paginate';
import {
  TEAM_GROUP_TEAMS_PAGE_SIZE,
  TEAM_MEMBER_PREVIEW_SIZE,
  TeamGroupsQueryDto,
  TeamGroupTeamsQueryDto,
} from '../dto/team-groups.dto';
import { TeamAuthorizationService } from './team-authorization.service';
import { TeamStatisticsService } from './team-statistics.service';

type Group = {
  organization: OrganizationSummaryDto;
  organizationIds: string[];
  total: number;
};

@Injectable()
export class TeamGroupsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: TeamAuthorizationService,
    private readonly hierarchy: OrganizationHierarchyService,
    private readonly statistics: TeamStatisticsService,
  ) {}

  private async getGroups(
    tx: Prisma.TransactionClient,
    scope: Prisma.TeamWhereInput,
  ) {
    // Only counts and organization IDs are read for groups outside the current page.
    const counts = await tx.team.groupBy({
      by: ['organizationId'],
      where: scope,
      _count: { _all: true },
    });
    const organizations = await this.hierarchy.getTeamGroupingOrganizations(
      counts.map(({ organizationId }) => organizationId),
      tx,
    );
    const groups = new Map<string, Group>();
    for (const { organizationId, _count } of counts) {
      const organization = organizations.get(organizationId);
      if (!organization) continue;
      let group = groups.get(organization.id);
      if (!group) {
        group = { organization, organizationIds: [], total: 0 };
        groups.set(organization.id, group);
      }
      group.organizationIds.push(organizationId);
      group.total += _count._all;
    }
    return [...groups.values()].sort(
      (left, right) =>
        left.organization.name.localeCompare(right.organization.name) ||
        left.organization.id.localeCompare(right.organization.id),
    );
  }

  private async getTeams(
    tx: Prisma.TransactionClient,
    scope: Prisma.TeamWhereInput,
    group: Group,
    query: TeamGroupTeamsQueryDto,
    now: Date,
  ) {
    return paginate(query, async (range) => {
      const teams = await tx.team.findMany({
        where: {
          AND: [scope, { organizationId: { in: group.organizationIds } }],
        },
        ...range,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          name: true,
          organizationId: true,
          organization: {
            select: { id: true, name: true, type: true, parentId: true },
          },
          manager: { select: { id: true, firstname: true, lastname: true } },
          members: {
            take: TEAM_MEMBER_PREVIEW_SIZE,
            orderBy: [{ lastname: 'asc' }, { firstname: 'asc' }, { id: 'asc' }],
            select: { id: true, firstname: true, lastname: true, image: true },
          },
          _count: { select: { members: true } },
        },
      });
      const statistics = await this.statistics.getByTeam(
        tx,
        teams.map(({ id }) => id),
        now,
      );
      return [
        teams.map(({ _count, ...team }) => ({
          ...team,
          membersCount: _count.members,
          ...statistics.get(team.id),
        })),
        group.total,
      ];
    });
  }

  findAll(query: TeamGroupsQueryDto, actor: string) {
    return this.prisma.$transaction(
      async (tx) => {
        const now = new Date();
        const scope = await this.authorization.getReadScope(actor, tx);
        const groups = await this.getGroups(tx, scope);
        const page = await paginate(query, async ({ skip, take }) => {
          const selected = groups.slice(
            skip,
            take === undefined ? undefined : skip + take,
          );
          const items = await Promise.all(
            selected.map(async (group) => ({
              organization: group.organization,
              teams: await this.getTeams(
                tx,
                scope,
                group,
                { limit: TEAM_GROUP_TEAMS_PAGE_SIZE },
                now,
              ),
            })),
          );
          return [items, groups.length];
        });
        const teamMembers: Prisma.UserWhereInput = {
          teamId: { not: null },
          team: { is: scope },
        };
        const userScope = Object.keys(scope).length ? teamMembers : {};
        const [employeesCount, membersCount, workingNowCount] =
          await Promise.all([
            tx.user.count({ where: teamMembers }),
            tx.user.count({ where: userScope }),
            this.statistics.countWorkingNow(tx, userScope),
          ]);
        return {
          ...page,
          statistics: {
            teamCount: groups.reduce((total, group) => total + group.total, 0),
            departmentCount: groups.filter(
              (group) => group.organization.type === 'department',
            ).length,
            employeesCount,
            membersCount,
            workingNowCount,
          },
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  findTeams(
    organizationId: string,
    query: TeamGroupTeamsQueryDto,
    actor: string,
  ) {
    return this.prisma.$transaction(
      async (tx) => {
        const scope = await this.authorization.getReadScope(actor, tx);
        const groups = await this.getGroups(tx, scope);
        const group = groups.find(
          (item) => item.organization.id === organizationId,
        );
        if (!group) throw new NotFoundException();
        return this.getTeams(tx, scope, group, query, new Date());
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }
}
