import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { SupabaseModule } from '../../supabase/supabase.module';
import { EmployerController } from './employer.controller';
import { EmployerService } from './employer.service';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [AiModule, SupabaseModule, NotificationsModule],
  controllers: [EmployerController],
  providers: [EmployerService],
})
export class EmployerModule {}
