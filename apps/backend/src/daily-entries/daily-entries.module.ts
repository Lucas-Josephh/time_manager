import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { DailyEntriesController } from './controllers/daily-entries.controller';
import { DailyEntriesService } from './services/daily-entries.service';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [DailyEntriesController],
  providers: [DailyEntriesService],
})
export class DailyEntriesModule {}
