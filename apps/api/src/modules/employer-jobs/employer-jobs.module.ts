import { Module } from '@nestjs/common';
import { SupabaseModule } from '../../supabase/supabase.module';
import { EmployerJobsController } from './employer-jobs.controller';
import { EmployerJobsService } from './employer-jobs.service';
import { EmployerRoleGuard } from './employer-role.guard';

@Module({
  imports: [SupabaseModule],
  controllers: [EmployerJobsController],
  providers: [EmployerJobsService, EmployerRoleGuard],
})
export class EmployerJobsModule {}
