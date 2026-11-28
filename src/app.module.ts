import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { GoalsModule } from './goals/goals.module';
import { TasksModule } from './tasks/tasks.module';
import { HabitsModule } from './habits/habits.module';
import { HealthModule } from './health/health.module';
import { NotesModule } from './notes/notes.module';
import { TimeTrackModule } from './time-track/time-track.module';
import { WealthModule } from './wealth/wealth.module';
import { AnimalsModule } from './animals/animals.module';
import { ProductionModule } from './production/production.module';
import { FarmHealthModule } from './farm-health/farm-health.module';
import { FarmInventoryModule } from './farm-inventory/farm-inventory.module';
import { PrayerModule } from './prayer/prayer.module';
import { AssistantModule } from './assistant/assistant.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        type: 'postgres',
        ...(process.env.MODE?.toLowerCase() === 'local'
          ? {
              url:
                process.env.LOCAL_DATABASE_URL ??
                'postgres://postgres:Qwerty%40123@localhost:5432/defiBot',
              ssl: false,
            }
          : {
              host: process.env.DATABASE_HOST ?? 'localhost',
              port: parseInt(process.env.DATABASE_PORT ?? '5432', 10),
              username: process.env.DATABASE_USER ?? 'postgres',
              password: process.env.DATABASE_PASSWORD ?? 'postgres',
              database: process.env.DATABASE_NAME ?? 'astra',
              ssl: process.env.DATABASE_SSL !== 'false',
            }),
        autoLoadEntities: true,
        synchronize:
          process.env.DATABASE_SYNC === 'true' ||
          process.env.NODE_ENV !== 'production',
      }),
    }),
    AuthModule,
    GoalsModule,
    TasksModule,
    WealthModule,
    AnimalsModule,
    ProductionModule,
    FarmHealthModule,
    FarmInventoryModule,
    TimeTrackModule,
    HabitsModule,
    HealthModule,
    NotesModule,
    PrayerModule,
    AssistantModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
