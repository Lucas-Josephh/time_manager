import { ApiProperty, ApiPropertyOptional, PickType } from '@nestjs/swagger';
import { Exclude, Expose, Type } from 'class-transformer';
import { Max } from 'class-validator';
import {
  PaginatedDto,
  PaginationQueryDto,
} from '../../common/pagination/pagination.dto';
import { OrganizationSummaryDto } from '../../organization/dto/organization.dto';
import { UserSummaryDto } from '../../user/dto/user.dto';
import { TeamListItemDto, TeamListStatisticsDto } from './team.dto';

export const TEAM_GROUP_PAGE_SIZE = 5;
export const TEAM_GROUP_TEAMS_PAGE_SIZE = 4;
export const TEAM_MEMBER_PREVIEW_SIZE = 5;

export class TeamGroupsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    default: TEAM_GROUP_PAGE_SIZE,
    minimum: 1,
    maximum: TEAM_GROUP_PAGE_SIZE,
  })
  @Max(TEAM_GROUP_PAGE_SIZE)
  limit = TEAM_GROUP_PAGE_SIZE;
}

export class TeamGroupTeamsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    default: TEAM_GROUP_TEAMS_PAGE_SIZE,
    minimum: 1,
    maximum: TEAM_GROUP_TEAMS_PAGE_SIZE,
  })
  @Max(TEAM_GROUP_TEAMS_PAGE_SIZE)
  limit = TEAM_GROUP_TEAMS_PAGE_SIZE;
}

@Exclude()
export class TeamMemberPreviewDto extends UserSummaryDto {
  @Expose()
  @ApiProperty({ type: String, nullable: true })
  image!: string | null;
}

@Exclude()
export class TeamCardDto extends PickType(TeamListItemDto, [
  'id',
  'name',
  'organizationId',
  'organization',
  'manager',
  'workingNowCount',
  'workedMinutesThisWeek',
] as const) {
  @Expose()
  @ApiProperty({
    minimum: 0,
    description: 'Nombre total de membres, indépendamment de l’aperçu.',
  })
  membersCount!: number;

  @Expose()
  @Type(() => TeamMemberPreviewDto)
  @ApiProperty({
    type: [TeamMemberPreviewDto],
    maxItems: TEAM_MEMBER_PREVIEW_SIZE,
  })
  members!: TeamMemberPreviewDto[];
}

export class TeamGroupTeamsPageDto extends PaginatedDto(TeamCardDto) {}

@Exclude()
export class TeamGroupDto {
  @Expose()
  @Type(() => OrganizationSummaryDto)
  @ApiProperty({ type: OrganizationSummaryDto })
  organization!: OrganizationSummaryDto;

  @Expose()
  @Type(() => TeamGroupTeamsPageDto)
  @ApiProperty({ type: TeamGroupTeamsPageDto })
  teams!: TeamGroupTeamsPageDto;
}

@Exclude()
export class TeamGroupsStatisticsDto extends TeamListStatisticsDto {
  @Expose()
  @ApiProperty({ minimum: 0 })
  teamCount!: number;

  @Expose()
  @ApiProperty({
    minimum: 0,
    description: 'Membres de toutes les équipes accessibles.',
  })
  employeesCount!: number;

  @Expose()
  @ApiProperty({
    minimum: 0,
    description:
      'Départements distincts représentés dans les équipes accessibles.',
  })
  departmentCount!: number;
}

export class TeamGroupsPageDto extends PaginatedDto(TeamGroupDto) {
  @Expose()
  @Type(() => TeamGroupsStatisticsDto)
  @ApiProperty({ type: TeamGroupsStatisticsDto })
  statistics!: TeamGroupsStatisticsDto;
}
