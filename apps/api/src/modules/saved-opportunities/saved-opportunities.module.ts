import { Module } from '@nestjs/common';
import { SupabaseModule } from '../../supabase/supabase.module';
import { SavedOpportunitiesController } from './saved-opportunities.controller';
import { SavedOpportunitiesService } from './saved-opportunities.service';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [SupabaseModule, NotificationsModule],
  controllers: [SavedOpportunitiesController],
  providers: [SavedOpportunitiesService],
  exports: [SavedOpportunitiesService],
})
export class SavedOpportunitiesModule {}
