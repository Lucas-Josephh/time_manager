import {
  Controller,
  Get,
  Header,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../../auth/guards/auth.guard';
import type { AuthRequest } from '../../auth/auth.types';
import { ApiResult } from '../../common/decorator/api-result.decorator';
import { PaginationQueryDto } from '../../common/pagination/pagination.dto';
import {
  ClockResponseDto,
  ClockSessionsResponseDto,
  ClockStateResponseDto,
  ClockSummaryResponseDto,
  QueryClockSummaryDto,
} from '../dto/clock-response.dto';
import {
  ApiClockController,
  ApiClockCurrent,
  ApiClockSessions,
  ApiClockStart,
  ApiClockStop,
  ApiClockSummary,
} from '../clock.swagger';
import { ClockService } from '../services/clock.service';

@ApiClockController()
@Controller('clock')
@UseGuards(AuthGuard)
export class ClockController {
  constructor(private readonly clockService: ClockService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiClockCurrent()
  @ApiResult({ type: ClockStateResponseDto, status: HttpStatus.OK })
  current(@Req() request: AuthRequest) {
    return this.clockService.current(request.session!.user.id);
  }

  @Get('summary')
  @Header('Cache-Control', 'private, no-store')
  @ApiClockSummary()
  @ApiResult({ type: ClockSummaryResponseDto, status: HttpStatus.OK })
  summary(
    @Query() { from, to }: QueryClockSummaryDto,
    @Req() request: AuthRequest,
  ) {
    return this.clockService.summary(request.session!.user.id, from, to);
  }

  @Get('sessions')
  @Header('Cache-Control', 'private, no-store')
  @ApiClockSessions()
  @ApiResult({ type: ClockSessionsResponseDto, status: HttpStatus.OK })
  sessions(@Query() query: PaginationQueryDto, @Req() request: AuthRequest) {
    return this.clockService.sessions(request.session!.user.id, query);
  }

  @Post('sessions')
  @ApiClockStart()
  @ApiResult({ type: ClockResponseDto, status: HttpStatus.CREATED })
  start(@Req() request: AuthRequest) {
    return this.clockService.start(request.session!.user.id);
  }

  @Put('sessions/:id/end')
  @ApiClockStop()
  @ApiResult({ type: ClockResponseDto, status: HttpStatus.OK })
  stop(@Param('id', ParseUUIDPipe) id: string, @Req() request: AuthRequest) {
    return this.clockService.stop(request.session!.user.id, id);
  }
}
