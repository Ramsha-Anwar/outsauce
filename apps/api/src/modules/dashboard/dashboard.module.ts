import { Module } from '@nestjs/common';
import { SupabaseModule } from '../../supabase/supabase.module';
import { RuleBasedRankerService } from '../opportunities/ranking/rule-based-ranker.service';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [SupabaseModule],
  controllers: [DashboardController],
  providers: [DashboardService, RuleBasedRankerService],
})
export class DashboardModule {}
