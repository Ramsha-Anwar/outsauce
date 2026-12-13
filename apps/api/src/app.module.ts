import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SupabaseModule } from './supabase/supabase.module';
import { AuthModule } from './modules/auth/auth.module';
import { OpportunitiesModule } from './modules/opportunities/opportunities.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';
import { ExportModule } from './modules/export/export.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { CvModule } from './modules/cv/cv.module';
import { AdminModule } from './modules/admin/admin.module';
import { HealthModule } from './modules/health/health.module';
import { EmployerModule } from './modules/employer/employer.module';
import { ProfileModule } from './modules/profile/profile.module';
import { EmployerJobsModule } from './modules/employer-jobs/employer-jobs.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    SupabaseModule,
    AuthModule,
    ProfileModule,
    OpportunitiesModule,
    WebhooksModule,
    ExportModule,
    NotificationsModule,
    CvModule,
    AdminModule,
    HealthModule,
    EmployerModule,
    EmployerJobsModule,
    DashboardModule,
  ],
})
export class AppModule {}
