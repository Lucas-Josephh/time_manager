import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose, Type } from 'class-transformer';
import { IsDate } from 'class-validator';

@Exclude()
class ClockSessionDto {
  @Expose()
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @Expose()
  @ApiProperty({ type: String, format: 'date-time' })
  startedAt!: Date;

  @Expose()
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  endedAt!: Date | null;

  @Expose()
  @ApiProperty({ type: String, format: 'date-time' })
  globalInDay!: Date;
}

@Exclude()
export class ClockResponseDto {
  @Expose()
  @Type(() => ClockSessionDto)
  @ApiProperty({ type: ClockSessionDto, nullable: true })
  session!: ClockSessionDto | null;
}

@Exclude()
export class ClockSessionsResponseDto {
  @Expose()
  @Type(() => ClockSessionDto)
  @ApiProperty({ type: [ClockSessionDto] })
  sessions!: ClockSessionDto[];
}

/** The period to read, `from` included and `to` excluded. */
export class QueryClockSessionsDto {
  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  from!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  to!: Date;
}
