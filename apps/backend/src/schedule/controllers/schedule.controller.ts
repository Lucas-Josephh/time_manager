import { ApiResult } from '../../common/decorator/api-result.decorator';
import {
  HttpStatus,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Query,
  Patch,
  Post,
  UseGuards,
  Req,
} from '@nestjs/common';
import {
  CreateScheduleDto,
  QueryScheduleDto,
  ScheduleListDto,
  ScheduleTreeDto,
  ScheduleResponseDto,
  UpdateScheduleDto,
} from '../dto/schedule.dto';
import { ScheduleService } from '../services/schedule.service';
import { AuthGuard } from '../../auth/guards/auth.guard';
import {
  ApiScheduleController,
  ApiScheduleCreate,
  ApiScheduleFindAll,
  ApiScheduleFindOne,
  ApiScheduleUpdate,
  ApiScheduleTree,
  ApiScheduleSubtree,
  ApiScheduleArchive,
  ApiScheduleRestore,
  ApiScheduleDelete,
} from '../schedule.swagger';
import { ApiOperation } from '@nestjs/swagger';
import { ApiValidationError } from '../../common/swagger/api-response.decorator';
import {
  AssignableUsersQueryDto,
  ScheduleAssignedUsersListDto,
} from '../dto/schedule-assignment.dto';
import { ScheduleAssignmentService } from '../services/assignment/schedule-assignment.service';
import { AuthRequest } from '../../auth/auth.types';

@ApiScheduleController()
@UseGuards(AuthGuard)
@Controller('schedule')
export class ScheduleController {
  constructor(
    private readonly scheduleService: ScheduleService,
    private readonly assignmentService: ScheduleAssignmentService,
  ) {}

  @Post()
  @ApiScheduleCreate()
  @ApiResult({
    type: ScheduleResponseDto,
    status: HttpStatus.CREATED,
  })
  create(@Body() dto: CreateScheduleDto, @Req() request: AuthRequest) {
    return this.scheduleService.create(dto, request.session!.user.id);
  }

  @Get('users')
  @ApiOperation({
    summary: 'Rechercher les utilisateurs à qui affecter un planning',
    description:
      'Limités au périmètre de gestion ; tous pour un administrateur. Tri par nom, prénom puis identifiant.',
  })
  @ApiValidationError()
  @ApiResult({ type: ScheduleAssignedUsersListDto, status: HttpStatus.OK })
  assignableUsers(
    @Query() query: AssignableUsersQueryDto,
    @Req() request: AuthRequest,
  ) {
    return this.assignmentService.assignableUsers(
      query,
      request.session!.user.id,
    );
  }

  @Get('tree')
  @ApiScheduleTree()
  @ApiResult({ type: ScheduleTreeDto, isArray: true, status: HttpStatus.OK })
  tree() {
    return this.scheduleService.tree();
  }

  @Get(':id/tree')
  @ApiScheduleSubtree()
  @ApiResult({ type: ScheduleTreeDto, isArray: true, status: HttpStatus.OK })
  subtree(@Param('id') id: string) {
    return this.scheduleService.tree(id);
  }

  @Get(':id')
  @ApiScheduleFindOne()
  @ApiResult({
    type: ScheduleResponseDto,
    allowEmpty: true,
    status: HttpStatus.OK,
  })
  findOne(@Param('id') id: string) {
    return this.scheduleService.findOne(id);
  }

  @Get()
  @ApiScheduleFindAll()
  @ApiResult({
    type: ScheduleListDto,
    status: HttpStatus.OK,
  })
  findAll(@Query() filters: QueryScheduleDto) {
    return this.scheduleService.findAll(filters);
  }

  @Patch(':id/archive')
  @ApiScheduleArchive()
  @ApiResult({ type: ScheduleResponseDto })
  archive(@Param('id') id: string, @Req() request: AuthRequest) {
    return this.scheduleService.setArchived(id, true, request.session!.user.id);
  }

  @Patch(':id/restore')
  @ApiScheduleRestore()
  @ApiResult({ type: ScheduleResponseDto })
  restore(@Param('id') id: string, @Req() request: AuthRequest) {
    return this.scheduleService.setArchived(
      id,
      false,
      request.session!.user.id,
    );
  }

  @Delete(':id')
  @ApiScheduleDelete()
  @ApiResult({ message: 'schedule_deleted' })
  delete(@Param('id') id: string, @Req() request: AuthRequest) {
    return this.scheduleService.delete(id, request.session!.user.id);
  }

  @Patch(':id')
  @ApiScheduleUpdate()
  @ApiResult({
    type: ScheduleResponseDto,
    status: HttpStatus.OK,
  })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateScheduleDto,
    @Req() request: AuthRequest,
  ) {
    return this.scheduleService.update(id, dto, request.session!.user.id);
  }
}
