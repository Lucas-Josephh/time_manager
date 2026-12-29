import { deletionConflict } from '../schedule.include';
import { createWeek, slotsToDay } from '../schedule-week';
import {
  getScheduleWeekErrors,
  isValidTimezone,
  isValidWeek,
} from '../schedule-validation';
import {
  Allow,
  ValidateBy,
  IsNotEmpty,
  IsString,
  IsDefined,
  IsObject,
  ValidateNested,
  MaxLength,
  IsOptional,
  IsIn,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Trim } from '../../common/decorator/transform/trim.decorator';
import { IsTime } from '../../common/validation/is-time.decorator';
import { TIME_PATTERN } from '../../common/validation/time.pattern';
import { Exclude, Expose, Transform, Type } from 'class-transformer';
import { DayOfWeek } from '../../generated/prisma/enums';
import { UserSummaryDto } from '../../user/dto/user.dto';
import {
  PaginatedDto,
  PaginationQueryDto,
} from '../../common/pagination/pagination.dto';

/**
 * TODO:
 * - Détails d'un schedule avec les totaux (heures, minutes, etc.)
 * - Détails d'un jour avec les totaux (heures, minutes, etc.)
 */

/**
 * DTO for a schedule time slot, including its start and end times.
 */
export class ScheduleTimeSlotDto {
  @ApiProperty({ example: '09:00', pattern: TIME_PATTERN.source })
  @IsString()
  @IsNotEmpty()
  @IsTime()
  startTime!: string;

  @ApiProperty({ example: '17:00', pattern: TIME_PATTERN.source })
  @IsString()
  @IsNotEmpty()
  @IsTime()
  endTime!: string;
}

/** A working day: start, lunch break, return from break and end of day. */
export class ScheduleDayDto {
  @ApiProperty({ example: '09:00', pattern: TIME_PATTERN.source })
  startTime!: string;

  @ApiPropertyOptional({
    example: '12:30',
    nullable: true,
    pattern: TIME_PATTERN.source,
    description: 'Début de la pause ; à fournir avec backToWorkTime.',
  })
  lunchTime?: string | null;

  @ApiPropertyOptional({
    example: '13:30',
    nullable: true,
    pattern: TIME_PATTERN.source,
    description: 'Fin de la pause ; à fournir avec lunchTime.',
  })
  backToWorkTime?: string | null;

  @ApiProperty({ example: '17:00', pattern: TIME_PATTERN.source })
  endTime!: string;
}

/** Working days indexed by the shared DayOfWeek enum, from Monday to Sunday. */
export class WeeklyScheduleDto {
  // Validated as a whole by isValidScheduleWeek.
  @Allow()
  @ApiProperty({
    type: [ScheduleDayDto],
    description: 'Journée du lundi : tableau vide pour un jour non travaillé.',
  })
  [DayOfWeek.MONDAY]!: ScheduleDayDto[];

  // Validated as a whole by isValidScheduleWeek.
  @Allow()
  @ApiProperty({
    type: [ScheduleDayDto],
    description: 'Journée du mardi : tableau vide pour un jour non travaillé.',
  })
  [DayOfWeek.TUESDAY]!: ScheduleDayDto[];

  // Validated as a whole by isValidScheduleWeek.
  @Allow()
  @ApiProperty({
    type: [ScheduleDayDto],
    description:
      'Journée du mercredi : tableau vide pour un jour non travaillé.',
  })
  [DayOfWeek.WEDNESDAY]!: ScheduleDayDto[];

  // Validated as a whole by isValidScheduleWeek.
  @Allow()
  @ApiProperty({
    type: [ScheduleDayDto],
    description: 'Journée du jeudi : tableau vide pour un jour non travaillé.',
  })
  [DayOfWeek.THURSDAY]!: ScheduleDayDto[];

  // Validated as a whole by isValidScheduleWeek.
  @Allow()
  @ApiProperty({
    type: [ScheduleDayDto],
    description:
      'Journée du vendredi : tableau vide pour un jour non travaillé.',
  })
  [DayOfWeek.FRIDAY]!: ScheduleDayDto[];

  // Validated as a whole by isValidScheduleWeek.
  @Allow()
  @ApiProperty({
    type: [ScheduleDayDto],
    description: 'Journée du samedi : tableau vide pour un jour non travaillé.',
  })
  [DayOfWeek.SATURDAY]!: ScheduleDayDto[];

  // Validated as a whole by isValidScheduleWeek.
  @Allow()
  @ApiProperty({
    type: [ScheduleDayDto],
    description:
      'Journée du dimanche : tableau vide pour un jour non travaillé.',
  })
  [DayOfWeek.SUNDAY]!: ScheduleDayDto[];
}

export class ScheduleDto {
  @ApiPropertyOptional({ example: 'Europe/Paris', default: 'Europe/Paris' })
  @IsOptional()
  @IsString()
  @ValidateBy({
    name: 'isScheduleTimezone',
    validator: { validate: isValidTimezone },
  })
  timezone?: string;

  @IsString()
  @IsNotEmpty()
  @Trim()
  @MaxLength(255)
  @ApiProperty({ example: 'Planning équipe matin', maxLength: 255 })
  name!: string;

  @IsDefined()
  @ValidateBy(
    {
      name: 'isValidScheduleWeek',
      validator: { validate: isValidWeek },
    },
    {
      message: 'invalid_schedule_slots',
      context: { fieldErrors: getScheduleWeekErrors },
    },
  )
  @IsObject()
  @ValidateNested()
  @Type(() => WeeklyScheduleDto)
  @ApiProperty({
    type: WeeklyScheduleDto,
    description:
      'Semaine complète : les sept jours sont obligatoires (tableau vide pour un jour non travaillé). Remplace toute la semaine lorsqu’elle est fournie.',
  })
  weeklySchedule!: WeeklyScheduleDto;
}

export class CreateScheduleDto extends ScheduleDto {}

export class UpdateScheduleDto extends PartialType(CreateScheduleDto, {
  skipNullProperties: true,
}) {}

@Exclude()
export class ScheduleTimeSlotResponseDto extends ScheduleTimeSlotDto {
  @Expose()
  declare startTime: string;

  @Expose()
  declare endTime: string;

  @Expose()
  @ApiProperty()
  id!: string;
}

@Exclude()
export class ScheduleDayResponseDto {
  @Expose()
  @ApiProperty()
  id!: string;

  @Expose()
  @ApiProperty({ enum: DayOfWeek })
  dayOfWeek!: DayOfWeek;

  @Expose()
  @ApiProperty({ type: [ScheduleTimeSlotResponseDto] })
  @Type(() => ScheduleTimeSlotResponseDto)
  timeSlots!: ScheduleTimeSlotResponseDto[];
}

@Exclude()
export class ScheduleResponseDto {
  @Expose()
  @ApiProperty({ example: 'Europe/Paris' })
  timezone!: string;

  @Expose()
  @ApiProperty()
  id!: string;

  @Expose()
  @ApiProperty()
  name!: string;

  @Expose()
  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @Expose()
  @ApiProperty({ type: UserSummaryDto })
  @Type(() => UserSummaryDto)
  createdBy!: UserSummaryDto;

  @Expose()
  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;

  @Expose()
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  archivedAt!: Date | null;

  @Expose()
  @ApiProperty({
    description:
      'Vrai si le planning n’a jamais servi : ni affectation, ni pointage, ni version dérivée.',
  })
  @Transform(({ obj }) => deletionConflict(obj._count) === null, {
    toClassOnly: true,
  })
  canDelete!: boolean;

  @Expose()
  @ApiProperty({ type: WeeklyScheduleDto })
  @Transform(
    ({ obj }) => {
      const week = createWeek<ScheduleDayDto[]>(() => []);
      for (const day of (obj.days ?? []) as ScheduleDayResponseDto[]) {
        if (day.dayOfWeek in week) {
          const workDay = slotsToDay(day.timeSlots);
          week[day.dayOfWeek] = workDay ? [workDay] : [];
        }
      }
      return week;
    },
    { toClassOnly: true },
  )
  weeklySchedule!: WeeklyScheduleDto;

  @Expose()
  @ApiProperty({ nullable: true })
  sourceWorkScheduleId!: string | null;
}

@Exclude()
export class ScheduleTreeDto extends ScheduleResponseDto {
  @Expose()
  @Type(() => ScheduleTreeDto)
  @ApiProperty({ type: () => [ScheduleTreeDto] })
  children!: ScheduleTreeDto[];
}

export class QueryScheduleDto extends PaginationQueryDto {
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @ApiPropertyOptional({ description: 'Filtre par nom de planning.' })
  name?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty()
  @ApiPropertyOptional({ description: 'Filtre par identifiant de créateur.' })
  createdBy?: string;

  @IsOptional()
  @IsIn(['active', 'archived'])
  @ApiPropertyOptional({ enum: ['active', 'archived'], default: 'active' })
  status?: 'active' | 'archived';
}
export class ScheduleListDto extends PaginatedDto(ScheduleResponseDto) {}
