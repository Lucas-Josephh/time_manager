import {
  PaginatedDto,
  PaginationMetaDto,
  PaginationQueryDto,
} from '../../common/pagination/pagination.dto';
import { Trim } from '../../common/decorator/transform/trim.decorator';
import { Reference } from '../../common/validation/reference.decorator';
import {
  ApiProperty,
  ApiPropertyOptional,
  IntersectionType,
  PartialType,
} from '@nestjs/swagger';
import { Exclude, Expose, Transform, Type } from 'class-transformer';
import { OrganizationType } from '../../generated/prisma/enums';
import { UserSummaryDto } from '../../user/dto/user.dto';
import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class OrganizationDto {
  @ApiProperty({ example: 'Technique', minLength: 1, maxLength: 255 })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({
    enum: OrganizationType,
    default: OrganizationType.organization,
  })
  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(OrganizationType)
  type?: OrganizationType;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description:
      "Parent existant. null rend l'organisation racine. Les cycles sont interdits.",
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @Reference('organization')
  @Trim()
  parentId?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Responsable existant. null retire le responsable.',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @Reference('user')
  @Trim()
  managerId?: string | null;
}

export class PartialOrganizationDto extends PartialType(OrganizationDto, {
  skipNullProperties: false,
}) {}

export class QueryOrganizationListDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    type: Boolean,
    default: false,
    description: 'Limiter aux organisations où la session peut créer une équipe, descendants inclus.',
  })
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsOptional()
  @IsBoolean()
  manageable?: boolean;

  @ApiPropertyOptional({
    type: Boolean,
    default: false,
    description:
      'true : renvoie toutes les organisations sur une seule page ; page et limit sont alors ignorés.',
  })
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsOptional()
  @IsBoolean()
  all?: boolean;

  @ApiPropertyOptional({
    enum: OrganizationType,
    description: 'Filtrer par type.',
  })
  @IsOptional()
  @IsEnum(OrganizationType)
  type?: OrganizationType;

  @ApiPropertyOptional({
    description: 'Recherche partielle sur le nom, sans distinction de casse.',
  })
  @Trim()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({
    description: 'Filtrer par organisation parente directe.',
  })
  @Trim()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  parentId?: string;

  @ApiPropertyOptional({ description: 'Filtrer par responsable.' })
  @Trim()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  managerId?: string;
}

@Exclude()
export class OrganizationSummaryDto {
  @Expose()
  @ApiProperty({ example: 'department-it' })
  id!: string;

  @Expose()
  @ApiProperty({ example: 'Technique' })
  name!: string;

  @Expose()
  @ApiProperty({ enum: OrganizationType })
  type!: OrganizationType;

  @Expose()
  @ApiProperty({ type: String, nullable: true })
  parentId!: string | null;
}

@Exclude()
export class OrganizationDetailsDto extends OrganizationSummaryDto {
  @Expose()
  @ApiProperty({ type: String, nullable: true })
  managerId!: string | null;

  @Expose()
  @ApiProperty({ format: 'date-time' })
  createdAt!: Date;

  @Expose()
  @ApiProperty({ format: 'date-time' })
  updatedAt!: Date;
}

export const ORGANIZATION_TEAM_PREVIEW_LIMIT = 5;

@Exclude()
export class OrganizationTeamPreviewDto {
  @Expose()
  @ApiProperty({ example: 'team-support' })
  id!: string;

  @Expose()
  @ApiProperty({ example: 'Support' })
  name!: string;
}

@Exclude()
export class OrganizationPreviewDto {
  @Expose()
  @Type(() => OrganizationTeamPreviewDto)
  @ApiProperty({
    type: [OrganizationTeamPreviewDto],
    maxItems: ORGANIZATION_TEAM_PREVIEW_LIMIT,
    description:
      'Équipes visibles de l’organisation, puis de ses descendants par ordre de proximité.',
  })
  teams!: OrganizationTeamPreviewDto[];

  @Expose()
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    example: 9,
    description:
      'Nombre total d’équipes visibles dans l’organisation et tous ses descendants.',
  })
  total!: number;
}

@Exclude()
export class OrganizationListItemDto extends OrganizationSummaryDto {
  @Expose()
  @Type(() => UserSummaryDto)
  @ApiProperty({ type: UserSummaryDto, nullable: true })
  manager!: UserSummaryDto | null;

  @Expose()
  @Type(() => OrganizationSummaryDto)
  @ApiProperty({ type: OrganizationSummaryDto, nullable: true })
  parent!: OrganizationSummaryDto | null;

  @Expose()
  @Type(() => OrganizationSummaryDto)
  @ApiProperty({
    type: [OrganizationSummaryDto],
    description: 'Enfants directs.',
  })
  children!: OrganizationSummaryDto[];

  @Expose()
  @Type(() => OrganizationPreviewDto)
  @ApiProperty({ type: OrganizationPreviewDto })
  preview!: OrganizationPreviewDto;
}

@Exclude()
export class OrganizationListKpisDto {
  @Expose()
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    description: 'Équipes visibles dans le périmètre filtré.',
  })
  totalTeams!: number;

  @Expose()
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    description:
      'Départements auxquels au moins une équipe visible est directement rattachée.',
  })
  totalDepartments!: number;

  @Expose()
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    description:
      'Utilisateurs directement rattachés aux organisations du périmètre filtré.',
  })
  totalEmployees!: number;
}

@Exclude()
export class OrganizationDetailViewDto extends IntersectionType(
  OrganizationDetailsDto,
  OrganizationListItemDto,
) {
  @Expose()
  @Type(() => OrganizationSummaryDto)
  @ApiProperty({
    type: [OrganizationSummaryDto],
    description: 'Parents, du plus proche au plus éloigné.',
  })
  parents!: OrganizationSummaryDto[];

  @Expose()
  @Type(() => OrganizationListKpisDto)
  @ApiProperty({ type: OrganizationListKpisDto })
  kpis!: OrganizationListKpisDto;
}

@Exclude()
export class OrganizationListMetaDto extends PaginationMetaDto {
  @Expose()
  @Type(() => OrganizationListKpisDto)
  @ApiProperty({ type: OrganizationListKpisDto })
  kpis!: OrganizationListKpisDto;
}

export class OrganizationListDto extends PaginatedDto(OrganizationListItemDto) {
  @Expose()
  @Type(() => OrganizationListMetaDto)
  @ApiProperty({ type: OrganizationListMetaDto })
  declare meta: OrganizationListMetaDto;
}
