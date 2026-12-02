import { Module } from '@nestjs/common';
import { SupabaseModule } from '../../supabase/supabase.module';
import { SavedOpportunitiesController } from './saved-opportunities.controller';
import { SavedOpportunitiesService } from './saved-opportunities.service';

@Module({
  imports: [SupabaseModule],
  controllers: [SavedOpportunitiesController],
  providers: [SavedOpportunitiesService],
  exports: [SavedOpportunitiesService],
})
export class SavedOpportunitiesModule {}
