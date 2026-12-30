import {
  IsArray,
  ArrayUnique,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateIf,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '../../common/decorator/transform/trim.decorator';
export class AddMembersDto {
  @Trim({ each: true })
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  memberIds!: string[];
}
export class TransferMemberDto {
  @ApiProperty()
  @Trim()
  @IsString()
  @IsNotEmpty()
  userId!: string;

  @ApiProperty({
    description:
      'Équipe source du transfert. La destination est le paramètre :id de la route.',
  })
  @Trim()
  @IsString()
  @IsNotEmpty()
  teamId!: string;
}
export class SetManagerDto {
  @ApiProperty({ type: String, nullable: true })
  @ValidateIf((_o, value) => value !== null)
  @Trim()
  @IsString()
  @IsNotEmpty()
  managerId!: string | null;
}
export class AvailableUsersQueryDto {
  @ApiProperty({ enum: ['member', 'transfer', 'manager'] })
  @IsIn(['member', 'transfer', 'manager'])
  usage!: 'member' | 'transfer' | 'manager';

  @ApiPropertyOptional({
    description:
      'Équipe cible. Obligatoire pour transfer et manager. Pour créer une équipe avec usage=member, fournir organizationId ; seuls les administrateurs peuvent omettre les deux.',
  })
  @ValidateIf((query: AvailableUsersQueryDto, value: unknown) =>
    query.usage !== 'member' || value !== undefined,
  )
  @Trim()
  @IsString()
  @IsNotEmpty()
  teamId?: string;

  @ApiPropertyOptional({
    description: 'Organisation cible à la création (usage=member, sans teamId). Droits de création requis dans cette organisation.',
  })
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  organizationId?: string;
}
