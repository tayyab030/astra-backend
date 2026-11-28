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
import {
  CreateFarmInventoryDto,
  UpdateFarmInventoryDto,
} from './dto/farm-inventory.dto';
import { FarmInventoryService } from './farm-inventory.service';

@Controller('farm-inventory')
export class FarmInventoryController {
  constructor(private readonly farmInventoryService: FarmInventoryService) {}

  @Get(['', '/'])
  list(@Req() req: AuthenticatedRequest) {
    return this.farmInventoryService.list(req.user!.sub);
  }

  @Post(['', '/'])
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateFarmInventoryDto,
  ) {
    return this.farmInventoryService.create(req.user!.sub, dto);
  }

  @Get([':id', ':id/'])
  getOne(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.farmInventoryService.getOne(req.user!.sub, id);
  }

  @Patch([':id', ':id/'])
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateFarmInventoryDto,
  ) {
    return this.farmInventoryService.update(req.user!.sub, id, dto);
  }

  @Delete([':id', ':id/'])
  remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.farmInventoryService.remove(req.user!.sub, id);
  }
}
