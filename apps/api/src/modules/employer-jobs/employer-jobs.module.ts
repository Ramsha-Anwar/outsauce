import { Module } from '@nestjs/common';
import { SupabaseModule } from '../../supabase/supabase.module';
import { EmployerJobsController } from './employer-jobs.controller';
import { EmployerJobsService } from './employer-jobs.service';
import { EmployerRoleGuard } from './employer-role.guard';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [SupabaseModule, NotificationsModule],
  controllers: [EmployerJobsController],
  providers: [EmployerJobsService, EmployerRoleGuard],
})
export class EmployerJobsModule {}
