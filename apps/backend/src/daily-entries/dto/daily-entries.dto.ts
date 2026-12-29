import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Exclude, Expose, Type } from 'class-transformer';
import { IsDate, IsOptional } from 'class-validator';
import {
  PaginatedDto,
  PaginationQueryDto,
} from '../../common/pagination/pagination.dto';

/** The four clock times of a day, as ISO 8601 date-times; each stays null until it is clocked. */
export class CreateDailyEntryDto {
  @ApiPropertyOptional({ type: String, format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  start_first?: Date;

  @ApiPropertyOptional({ type: String, format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  lunch_first?: Date;

  @ApiPropertyOptional({ type: String, format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  back_first?: Date;

  @ApiPropertyOptional({ type: String, format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  end_first?: Date;
}

export class UpdateDailyEntryDto extends PartialType(CreateDailyEntryDto) {}

/** Pagination only: a user only ever lists their own entries. */
export class QueryDailyEntriesDto extends PaginationQueryDto {}

@Exclude()
export class DailyEntryResponseDto {
  @Expose()
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @Expose()
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  start_first!: Date | null;

  @Expose()
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lunch_first!: Date | null;

  @Expose()
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  back_first!: Date | null;

  @Expose()
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  end_first!: Date | null;

  @Expose()
  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @Expose()
  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;
}

export class DailyEntryListDto extends PaginatedDto(DailyEntryResponseDto) {}
