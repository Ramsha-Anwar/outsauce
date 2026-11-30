import { Module } from '@nestjs/common';
import { RuleBasedRankerService } from './rule-based-ranker.service';
import { AiRankerService } from './ai-ranker.service';

@Module({
  providers: [RuleBasedRankerService, AiRankerService],
  exports: [RuleBasedRankerService, AiRankerService],
})
export class RankingModule {}