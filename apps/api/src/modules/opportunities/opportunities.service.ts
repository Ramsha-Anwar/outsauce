import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type {
  OpportunitySourceAdapter,
  SearchCriteria,
} from '@outsauce/shared';
import { RuleBasedRankerService } from './ranking/rule-based-ranker.service';
import { AiRankerService } from './ranking/ai-ranker.service';
import { HimalayasAdapter } from './adapters/himalayas.adapter';
import { SkillzDunyaAdapter } from './adapters/skillzdunya.adapter';
import { RemotiveAdapter } from './adapters/remotive.adapter';
import { JobicyAdapter } from './adapters/jobicy.adapter';
import { RemoteOKAdapter } from './adapters/remoteok.adapter';
import { ArbeitnowAdapter } from './adapters/arbeitnow.adapter';
import {
  ListFilters,
  OpportunitiesRepository,
  OpportunityRow,
} from './opportunities.repository';

export interface SyncResponse {
  sourceKey: string;
  itemsFetched: number;
  itemsInserted: number;
  itemsUpdated: number;
  fetchedAt: string;
  sourceError?: {
    code: string;
    message: string;
    httpStatus?: number;
    retryAfterMs?: number;
  };
}

@Injectable()
export class OpportunitiesService {
  private readonly logger = new Logger(OpportunitiesService.name);
  private readonly adapters: Map<string, OpportunitySourceAdapter>;

  constructor(
    private readonly himalayasAdapter: HimalayasAdapter,
    private readonly skillzDunyaAdapter: SkillzDunyaAdapter,
    private readonly remotiveAdapter: RemotiveAdapter,
    private readonly jobicyAdapter: JobicyAdapter,
    private readonly remoteOkAdapter: RemoteOKAdapter,
    private readonly arbeitnowAdapter: ArbeitnowAdapter,
    private readonly repository: OpportunitiesRepository,
    private readonly ruleBasedRanker: RuleBasedRankerService, 
    private readonly aiRanker: AiRankerService, 
  ) {
    this.adapters = new Map<string, OpportunitySourceAdapter>([
      [this.himalayasAdapter.sourceKey, this.himalayasAdapter],
      [this.skillzDunyaAdapter.sourceKey, this.skillzDunyaAdapter],
      [this.remotiveAdapter.sourceKey, this.remotiveAdapter],
      [this.jobicyAdapter.sourceKey, this.jobicyAdapter],
      [this.remoteOkAdapter.sourceKey, this.remoteOkAdapter],
      [this.arbeitnowAdapter.sourceKey, this.arbeitnowAdapter],
    ]);
  }

  async getRankedOpportunities(
    userId: string,
    query: any,
    useAi: boolean = true // Default AI true
  ) {
    // 1. User ka profile fetch karein (Database se)
    const supabase = this.repository['supabaseService'].getAdminClient();
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('skills, headline, location')
      .eq('id', userId)
      .single();

    if (error) throw error;

    const userRankingProfile = {
      skills: profile?.skills || [],
      targetRoles: profile?.headline ? [profile.headline] : [],
      location: profile?.location || null,
      bio: null,
    };

    // 2. Jobs fetch karein (Repository ke 'list' method se)
    const opportunitiesResponse = await this.repository.list(query);
    const opportunities = (opportunitiesResponse as any).items || opportunitiesResponse;

    // 3. Score generate karein (AI ya Rule-based)
    let rankedResults: any[] = [];
    
    if (useAi) {
      try {
        // AI Ranker (Batch = 5)
        const aiScores = await this.aiRanker.scoreBatch(userRankingProfile, opportunities as any);
        
        // Jobs aur Scores ko merge karein
        rankedResults = opportunities.map((job: any) => {
          const scoreData = aiScores.find((s: any) => s.opportunityId === job.externalId);
          return { ...job, matchScore: scoreData || this.ruleBasedRanker.score(userRankingProfile, job) };
        });
      } catch (e) {
        // Fallback to Rule-based if AI crashes
        rankedResults = opportunities.map((job: any) => ({
          ...job, 
          matchScore: this.ruleBasedRanker.score(userRankingProfile, job)
        }));
      }
    } else {
      // Sirf Rule-based
      rankedResults = opportunities.map((job: any) => ({
        ...job, 
        matchScore: this.ruleBasedRanker.score(userRankingProfile, job)
      }));
    }

    // 4. Score ke hisaab se sort karein (Highest first)
    rankedResults.sort((a: any, b: any) => b.matchScore.score - a.matchScore.score);

    return rankedResults;
  }

  getAvailableSources(): string[] {
    return Array.from(this.adapters.keys());
  }

  async sync(
    sourceKey: string,
    criteria: SearchCriteria,
  ): Promise<SyncResponse> {
    const adapter = this.adapters.get(sourceKey);
    if (!adapter) {
      throw new BadRequestException(
        `Unknown source '${sourceKey}'. Available: ${this.getAvailableSources().join(', ')}`,
      );
    }

    this.logger.log(`sync start: source=${sourceKey} criteria=${JSON.stringify(criteria)}`);
    const result = await adapter.search(criteria);

    if (!result.ok) {
      this.logger.warn(
        `sync failed: source=${sourceKey} code=${result.error.code} msg=${result.error.message}`,
      );
      return {
        sourceKey,
        itemsFetched: 0,
        itemsInserted: 0,
        itemsUpdated: 0,
        fetchedAt: new Date().toISOString(),
        sourceError: {
          code: result.error.code,
          message: result.error.message,
          httpStatus: result.error.httpStatus,
          retryAfterMs: result.error.retryAfterMs,
        },
      };
    }

    const upsert = await this.repository.upsertMany(result.page.items);
    this.logger.log(
      `sync ok: source=${sourceKey} fetched=${result.page.items.length} inserted=${upsert.inserted} updated=${upsert.updated}`,
    );

    return {
      sourceKey,
      itemsFetched: result.page.items.length,
      itemsInserted: upsert.inserted,
      itemsUpdated: upsert.updated,
      fetchedAt: result.page.fetchedAt,
    };
  }

  async list(filters: ListFilters) {
    return this.repository.list(filters);
  }

  async getById(id: string): Promise<OpportunityRow> {
    const item = await this.repository.findById(id);
    if (!item) {
      throw new NotFoundException(`Opportunity '${id}' not found`);
    }
    return item;
  }
}