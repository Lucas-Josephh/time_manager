import { ApiResult } from '../../common/decorator/api-result.decorator';
import { AvailableUsersQueryDto, SetManagerDto } from '../dto/team-actions.dto';
import {
  ApiTeamController,
  ApiTeamCreate,
  ApiTeamUpdate,
  ApiTeamDelete,
  ApiTeamFindAll,
  ApiTeamFindAvailableUsers,
  ApiTeamFindOne,
  ApiTeamSetManager,
} from '../team.swagger';
import {
  HttpStatus,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { TeamService } from '../services/team.service';
import { TeamGroupsService } from '../services/team-groups.service';
import { ApiOperation } from '@nestjs/swagger';
import {
  TeamGroupsQueryDto,
  TeamGroupTeamsQueryDto,
  TeamGroupsPageDto,
  TeamGroupTeamsPageDto,
} from '../dto/team-groups.dto';
import { AuthGuard } from '../../auth/guards/auth.guard';
import type { AuthRequest } from '../../auth/auth.types';
import { UserSummaryDto } from '../../user/dto/user.dto';
import {
  PartialSetTeamDto,
  QuerySetTeamDto,
  SetTeamDto,
  TeamDetailsDto,
  TeamListDto,
  TeamWithRelationsDto,
} from '../dto/team.dto';

@ApiTeamController()
@Controller('team')
@UseGuards(AuthGuard)
export class TeamController {
  constructor(
    private readonly teamService: TeamService,
    private readonly groups: TeamGroupsService,
  ) {}

  @Get('groups')
  @ApiOperation({
    summary: 'Lister les sections d’équipes',
    description: '5 sections maximum par page, 4 équipes par aperçu et 5 membres par carte. Département le plus proche ou organisation directe à défaut. Totaux globaux indépendants de la pagination ; droits de lecture des équipes appliqués.',
  })
  @ApiResult({ type: TeamGroupsPageDto, message: 'team_groups_listed' })
  findGroups(@Query() query: TeamGroupsQueryDto, @Req() request: AuthRequest) {
    return this.groups.findAll(query, request.session!.user.id);
  }

  @Get('groups/:organizationId/teams')
  @ApiOperation({
    summary: 'Charger les équipes suivantes d’une section',
    description: '4 équipes maximum par page, triées par nom puis identifiant. Même regroupement et droits que la liste des sections. Section absente ou inaccessible : 404.',
  })
  @ApiResult({ type: TeamGroupTeamsPageDto, message: 'team_group_teams_listed' })
  findGroupTeams(
    @Param('organizationId') organizationId: string,
    @Query() query: TeamGroupTeamsQueryDto,
    @Req() request: AuthRequest,
  ) {
    return this.groups.findTeams(organizationId, query, request.session!.user.id);
  }

  @ApiTeamCreate()
  @Post()
  @ApiResult({
    type: TeamWithRelationsDto,
    status: HttpStatus.CREATED,
    message: 'team_created',
  })
  create(@Body() dto: SetTeamDto, @Req() request: AuthRequest) {
    return this.teamService.create(dto, request.session!.user.id);
  }

  @ApiTeamUpdate()
  @Patch(':id')
  @ApiResult({
    type: TeamWithRelationsDto,
    status: HttpStatus.OK,
    message: 'team_partially_updated',
  })
  update(
    @Param('id') id: string,
    @Body() dto: PartialSetTeamDto,
    @Req() request: AuthRequest,
  ) {
    return this.teamService.update(id, dto, request.session!.user.id);
  }

  @ApiTeamDelete()
  @Delete(':id')
  @ApiResult({
    type: TeamDetailsDto,
    status: HttpStatus.OK,
    message: 'team_deleted',
  })
  delete(@Param('id') id: string, @Req() request: AuthRequest) {
    return this.teamService.delete(id, request.session!.user.id);
  }

  @ApiTeamFindAll()
  @Get()
  @ApiResult({
    type: TeamListDto,
    status: HttpStatus.OK,
    message: 'team_listed',
  })
  findAll(@Query() query: QuerySetTeamDto, @Req() request: AuthRequest) {
    return this.teamService.findAll(query, request.session!.user.id);
  }


  @ApiTeamFindAvailableUsers()
  @Get('available-users')
  @ApiResult({
    type: UserSummaryDto,
    status: HttpStatus.OK,
    message: 'team_available_users_listed',
    isArray: true,
  })
  findAvailableUsers(
    @Req() request: AuthRequest,
    @Query() query: AvailableUsersQueryDto,
  ) {
    return this.teamService.findAvailableUsers(request.session!.user.id, query);
  }

  @ApiTeamFindOne()
  @Get(':id')
  @ApiResult({
    type: TeamWithRelationsDto,
    status: HttpStatus.OK,
  })
  findOne(@Param('id') id: string, @Req() request: AuthRequest) {
    return this.teamService.findOne(id, request.session!.user.id);
  }

  @ApiTeamSetManager()
  @Patch(':id/manager')
  @ApiResult({
    type: TeamWithRelationsDto,
    status: HttpStatus.OK,
  })
  setManager(
    @Param('id') id: string,
    @Body() dto: SetManagerDto,
    @Req() request: AuthRequest,
  ) {
    return this.teamService.setManager(
      id,
      dto.managerId,
      request.session!.user.id,
    );
  }
}
