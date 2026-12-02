import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SupabaseModule } from './supabase/supabase.module';
import { AuthModule } from './modules/auth/auth.module';
import { ScrapesModule } from './modules/scrapes/scrapes.module';
import { OpportunitiesModule } from './modules/opportunities/opportunities.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';
import { LeadsModule } from './modules/leads/leads.module';
import { ExportModule } from './modules/export/export.module';
import { BillingModule } from './modules/billing/billing.module';
import { NetworkModule } from './modules/network/network.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { AiToolsModule } from './modules/ai-tools/ai-tools.module';
import { CvModule } from './modules/cv/cv.module';
import { AdminModule } from './modules/admin/admin.module';
import { HealthModule } from './modules/health/health.module';
import { EmployerModule } from './modules/employer/employer.module';

import { ProfileModule } from './modules/profile/profile.module';
import { EmployerJobsModule } from './modules/employer-jobs/employer-jobs.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    SupabaseModule,
    AuthModule,
    ProfileModule,
    ScrapesModule,
    OpportunitiesModule,
    WebhooksModule,
    LeadsModule,
    ExportModule,
    BillingModule,
    NetworkModule,
    NotificationsModule,
    AiToolsModule,
    CvModule,
    AdminModule,
    HealthModule,
    EmployerModule,
    EmployerJobsModule,
  ],
})
export class AppModule {}
