import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnimalsModule } from '../animals/animals.module';
import { FarmHealthRecord } from './entities/farm-health-record.entity';
import { FarmHealthController } from './farm-health.controller';
import { FarmHealthService } from './farm-health.service';

@Module({
  imports: [TypeOrmModule.forFeature([FarmHealthRecord]), AnimalsModule],
  controllers: [FarmHealthController],
  providers: [FarmHealthService],
  exports: [FarmHealthService],
})
export class FarmHealthModule {}
