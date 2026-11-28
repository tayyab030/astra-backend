import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/types/authenticated-request';
import { CreateFarmHealthDto, UpdateFarmHealthDto } from './dto/farm-health.dto';
import { FarmHealthService } from './farm-health.service';

@Controller('farm-health')
export class FarmHealthController {
  constructor(private readonly farmHealthService: FarmHealthService) {}

  @Get(['', '/'])
  list(@Req() req: AuthenticatedRequest) {
    return this.farmHealthService.list(req.user!.sub);
  }

  @Post(['', '/'])
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateFarmHealthDto) {
    return this.farmHealthService.create(req.user!.sub, dto);
  }

  @Get([':id', ':id/'])
  getOne(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.farmHealthService.getOne(req.user!.sub, id);
  }

  @Patch([':id', ':id/'])
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateFarmHealthDto,
  ) {
    return this.farmHealthService.update(req.user!.sub, id, dto);
  }

  @Delete([':id', ':id/'])
  remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.farmHealthService.remove(req.user!.sub, id);
  }
}
