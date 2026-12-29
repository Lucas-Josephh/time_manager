import {
  Body,
  Controller,
  Get,
  Header,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { AuthRequest } from '../../auth/auth.types';
import { AuthGuard } from '../../auth/guards/auth.guard';
import { ApiResult } from '../../common/decorator/api-result.decorator';
import {
  ApiDailyEntriesController,
  ApiDailyEntriesCreate,
  ApiDailyEntriesFindAll,
  ApiDailyEntriesFindOne,
  ApiDailyEntriesUpdate,
} from '../daily-entries.swagger';
import {
  CreateDailyEntryDto,
  DailyEntryListDto,
  DailyEntryResponseDto,
  QueryDailyEntriesDto,
  UpdateDailyEntryDto,
} from '../dto/daily-entries.dto';
import { DailyEntriesService } from '../services/daily-entries.service';

@ApiDailyEntriesController()
@Controller('daily-entries')
@UseGuards(AuthGuard)
export class DailyEntriesController {
  constructor(private readonly dailyEntriesService: DailyEntriesService) {}

  @Post()
  @ApiDailyEntriesCreate()
  @ApiResult({ type: DailyEntryResponseDto, status: HttpStatus.CREATED })
  create(@Body() dto: CreateDailyEntryDto, @Req() request: AuthRequest) {
    return this.dailyEntriesService.create(request.session!.user.id, dto);
  }

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiDailyEntriesFindAll()
  @ApiResult({ type: DailyEntryListDto, status: HttpStatus.OK })
  findAll(@Query() query: QueryDailyEntriesDto, @Req() request: AuthRequest) {
    return this.dailyEntriesService.findAll(request.session!.user.id, query);
  }

  @Get(':id')
  @Header('Cache-Control', 'private, no-store')
  @ApiDailyEntriesFindOne()
  @ApiResult({ type: DailyEntryResponseDto, status: HttpStatus.OK })
  findOne(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthRequest) {
    return this.dailyEntriesService.findOne(request.session!.user.id, id);
  }

  @Patch(':id')
  @ApiDailyEntriesUpdate()
  @ApiResult({ type: DailyEntryResponseDto, status: HttpStatus.OK })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDailyEntryDto,
    @Req() request: AuthRequest,
  ) {
    return this.dailyEntriesService.update(request.session!.user.id, id, dto);
  }
}
