import { Module } from '@nestjs/common';
import { SupabaseModule } from '../../supabase/supabase.module';
import { HimalayasAdapter } from './adapters/himalayas.adapter';
import { SkillzDunyaAdapter } from './adapters/skillzdunya.adapter';
import { OpportunitiesRepository } from './opportunities.repository';
import { OpportunitiesService } from './opportunities.service';
import { OpportunitiesController } from './opportunities.controller';
import { RemotiveAdapter } from './adapters/remotive.adapter';
import { JobicyAdapter } from './adapters/jobicy.adapter';
import { ArbeitnowAdapter } from './adapters/arbeitnow.adapter';
import { RemoteOKAdapter } from './adapters/remoteok.adapter';
import { RankingModule } from './ranking/ranking.module';
import { SavedOpportunitiesModule } from '../saved-opportunities/saved-opportunities.module';

@Module({
  imports: [SupabaseModule, RankingModule, SavedOpportunitiesModule],
  controllers: [OpportunitiesController],
  providers: [
    HimalayasAdapter,
    SkillzDunyaAdapter,
    RemotiveAdapter,
    JobicyAdapter,
    RemoteOKAdapter,
    ArbeitnowAdapter,
    OpportunitiesRepository,
    OpportunitiesService,
  ],
  exports: [OpportunitiesService, OpportunitiesRepository],
})
export class OpportunitiesModule {}
