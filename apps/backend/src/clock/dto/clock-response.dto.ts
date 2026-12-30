import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose, Type } from 'class-transformer';
import { IsISO8601, Matches } from 'class-validator';
import type { ClockDayStatus } from '../clock-summary';

@Exclude()
class ClockSessionDto {
  @Expose()
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @Expose()
  @ApiProperty({ type: String, format: 'date-time' })
  startedAt!: Date;

  @Expose()
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Début de la pause déjeuner, null tant qu’elle n’est pas pointée.',
  })
  lunchAt!: Date | null;

  @Expose()
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Retour de la pause déjeuner, null tant qu’il n’est pas pointé.',
  })
  backToWorkAt!: Date | null;

  @Expose()
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Départ de la journée, null tant que la session est ouverte.',
  })
  endedAt!: Date | null;
}

@Exclude()
export class ClockResponseDto {
  @Expose()
  @Type(() => ClockSessionDto)
  @ApiProperty({ type: ClockSessionDto, nullable: true })
  session!: ClockSessionDto | null;
}

@Exclude()
export class ClockStateResponseDto extends ClockResponseDto {
  @Expose()
  @Type(() => ClockSessionDto)
  @ApiProperty({
    type: ClockSessionDto,
    nullable: true,
    description:
      'Dernière session si elle a été annulée parce que le départ n’a pas été pointé.',
  })
  cancelledSession!: ClockSessionDto | null;
}

@Exclude()
class ClockDayDto {
  @Expose()
  @ApiProperty({ format: 'date', example: '2026-12-29' })
  date!: string;

  @Expose()
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  clockIn!: Date | null;

  @Expose()
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lunchStart!: Date | null;

  @Expose()
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lunchEnd!: Date | null;

  @Expose()
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  clockOut!: Date | null;

  @Expose()
  @ApiProperty({
    description: 'Minutes travaillées, sessions terminées uniquement.',
    example: 420,
  })
  workedMinutes!: number;

  @Expose()
  @ApiProperty({
    description: 'Minutes prévues au planning, pause non comprise.',
    example: 420,
  })
  plannedMinutes!: number;

  @Expose()
  @ApiProperty({
    type: String,
    enum: ['completed', 'missing', 'review'],
    nullable: true,
    description:
      '`review` au-delà de la durée quotidienne maximale. Null tant que la journée n’est pas finie, ou pour un jour de repos sans pointage.',
  })
  status!: ClockDayStatus | null;
}

@Exclude()
export class ClockSummaryResponseDto {
  @Expose()
  @Type(() => ClockDayDto)
  @ApiProperty({ type: [ClockDayDto] })
  days!: ClockDayDto[];
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** The calendar days to summarize, both included. */
export class QueryClockSummaryDto {
  @ApiProperty({ format: 'date', example: '2026-12-28' })
  @Matches(DATE_PATTERN)
  @IsISO8601({ strict: true })
  from!: string;

  @ApiProperty({ format: 'date', example: '2027-01-01' })
  @Matches(DATE_PATTERN)
  @IsISO8601({ strict: true })
  to!: string;
}
