import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FarmInventoryItem } from './entities/farm-inventory-item.entity';
import { FarmInventoryController } from './farm-inventory.controller';
import { FarmInventoryService } from './farm-inventory.service';

@Module({
  imports: [TypeOrmModule.forFeature([FarmInventoryItem])],
  controllers: [FarmInventoryController],
  providers: [FarmInventoryService],
  exports: [FarmInventoryService],
})
export class FarmInventoryModule {}
