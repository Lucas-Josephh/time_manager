import { PaginatedDto, PaginationQueryDto } from '../../common/pagination/pagination.dto';
import { Trim } from '../../common/decorator/transform/trim.decorator';
import { Unique } from '../../common/validation/unique.decorator';
import { Reference } from '../../common/validation/reference.decorator';
import { OrganizationSummaryDto } from '../../organization/dto/organization.dto';
import { UserSummaryDto } from '../../user/dto/user.dto';
import { Exclude, Expose, Transform, Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType, OmitType } from '@nestjs/swagger';

export class SetTeamDto {
  @ApiProperty({
    description:
      'Nom unique, nettoyé des espaces aux extrémités. En modification, le nom actuel de cette équipe est autorisé.',
    example: 'Support',
    minLength: 1,
    maxLength: 255,
  })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  @Unique('team', 'name', ({ request }) => {
    const id = request?.params.id;
    return request?.method === 'PATCH' && typeof id === 'string'
      ? { id: { not: id } }
      : {};
  })
  name!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    minLength: 1,
    description:
      'Tout utilisateur existant, sauf un membre de cette équipe. Ne modifie aucune appartenance',
    example: 'default-admin',
  })
  @Trim()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @Reference('user')
  managerId?: string | null;

  @ApiProperty({
    description: "Identifiant d'un organisation existant.",
    example: 'department-it',
    minLength: 1,
  })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @Reference('organization')
  organizationId!: string;

  @ApiPropertyOptional({
    type: [String],
    example: ['user-1', 'user-2'],
    description:
      'Utilisateurs à affecter à la nouvelle équipe. Ceux déjà dans une autre équipe sont transférés automatiquement, sous réserve des droits sur leur équipe source. Le manager est exclu.',
  })
  @Trim({ each: true })
  @ValidateIf((_object, value) => value !== undefined)
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  memberIds?: string[];
}

export class PartialSetTeamDto extends PartialType(OmitType(SetTeamDto, ['managerId', 'memberIds'] as const), { skipNullProperties: false }) {}

export class QuerySetTeamDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    type: Boolean,
    default: false,
    description:
      'true : renvoie toutes les équipes accessibles ; page et limit sont ignorés.',
  })
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsOptional()
  @IsBoolean()
  all?: boolean;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  @ApiPropertyOptional({ description: "Recherche partielle sur le nom, sans distinction de casse." })
  name?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @ApiPropertyOptional({ description: "Identifiant de l'organisation." })
  organizationId?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @ApiPropertyOptional({ description: "Identifiant du responsable." })
  managerId?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @ApiPropertyOptional({
    description: "Identifiant d'un utilisateur membre de l'équipe.",
  })
  memberId?: string;
}

@Exclude()
export class TeamDetailsDto {
  @Expose()
  @ApiProperty({ example: 'team-administration' })
  id!: string;

  @Expose()
  @ApiProperty({ example: 'Administration' })
  name!: string;

  @Expose()
  @ApiProperty({ example: 'department-operations' })
  organizationId!: string;

  @Expose()
  @ApiProperty({ type: String, nullable: true, example: 'default-admin' })
  managerId!: string | null;

  @Expose()
  @ApiProperty({ format: 'date-time', example: '2026-10-14T12:00:00.000Z' })
  createdAt!: string;

  @Expose()
  @ApiProperty({ format: 'date-time', example: '2026-10-14T12:00:00.000Z' })
  updatedAt!: string;
}

@Exclude()
export class TeamWithRelationsDto extends TeamDetailsDto {
  @Expose()
  @ApiProperty({ type: OrganizationSummaryDto })
  @Type(() => OrganizationSummaryDto)
  organization!: OrganizationSummaryDto;

  @Expose()
  @ApiProperty({
    type: UserSummaryDto,
    nullable: true,
    description:
      'Profil utilisateur du responsable, ou null si aucun responsable.',
    example: {
      id: 'default-admin',
      firstname: 'Admin',
      lastname: 'Time Manager',
    },
  })
  @Type(() => UserSummaryDto)
  manager!: UserSummaryDto | null;

  @Expose()
  @ApiProperty({
    type: [UserSummaryDto],
    description: "Profils utilisateurs des membres de l'équipe.",
    example: [],
  })
  @Type(() => UserSummaryDto)
  members!: UserSummaryDto[];
}

@Exclude()
export class TeamListItemDto extends TeamWithRelationsDto {
  @Expose()
  @Type(() => OrganizationSummaryDto)
  @ApiProperty({
    type: OrganizationSummaryDto,
    description:
      "Département de rattachement le plus proche, ou organisation directe si aucun département n'existe dans ses ancêtres.",
  })
  groupingOrganization!: OrganizationSummaryDto;

  @Expose()
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    example: 3,
    description: "Membres de l'équipe dont une session de travail est en cours.",
  })
  workingNowCount!: number;

  @Expose()
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    example: 1920,
    description:
      "Minutes travaillées par les membres actuels depuis lundi à minuit (Europe/Paris), sessions en cours incluses jusqu'à maintenant.",
  })
  workedMinutesThisWeek!: number;
}

@Exclude()
export class TeamListStatisticsDto {
  @Expose()
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    example: 30,
    description:
      'Dénominateur du taux de présence : tous les utilisateurs pour un administrateur (même sans équipe), ou les membres des équipes accessibles pour un manager. Indépendant des filtres et de la page.',
  })
  membersCount!: number;

  @Expose()
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    example: 18,
    description:
      'Utilisateurs au travail : toute l’entreprise pour un administrateur (même sans équipe), ou les membres des équipes accessibles pour un manager. Sessions ouvertes non annulées uniquement. Indépendant des filtres et de la page.',
  })
  workingNowCount!: number;
}

export class TeamListDto extends PaginatedDto(TeamListItemDto) {
  @Expose()
  @Type(() => TeamListStatisticsDto)
  @ApiProperty({ type: TeamListStatisticsDto })
  statistics!: TeamListStatisticsDto;
}
