import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type {
  EmploymentType,
  OpportunitySourceAdapter,
  SearchCriteria,
  SalaryPeriod,
  WorkMode,
  OpportunityStatus,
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
    filters: ListFilters,
    useAi: boolean = true,
  ) {
    await this.repository.markStaleEmployerPosts();
    const userRankingProfile = await this.repository.getUserProfile(userId);
    const response = await this.repository.list(filters);
    const normalized = response.items.map((row) => ({
      row,
      normalized: { ...this.toNormalized(row), externalId: row.id },
    }));
    const baseline = new Map(
      normalized.map(({ row, normalized: job }) => [
        row.id,
        this.ruleBasedRanker.score(userRankingProfile, job),
      ]),
    );
    const aiCandidates = useAi
      ? [...baseline.entries()]
          .sort((a, b) => b[1].score - a[1].score)
          .slice(0, 20)
      : [];
    const aiIds = new Set(aiCandidates.map(([id]) => id));
    const aiJobs = normalized
      .filter(({ row }) => aiIds.has(row.id))
      .map(({ normalized: job }) => job);
    let aiScores = [] as Awaited<ReturnType<AiRankerService['scoreBatch']>>;
    if (aiJobs.length) {
      try {
        aiScores = await this.aiRanker.scoreBatch(userRankingProfile, aiJobs);
      } catch (error) {
        this.logger.warn(
          `AI ranking failed; using baseline scores: ${(error as Error).message}`,
        );
      }
    }
    const aiById = new Map(
      aiScores.map((score) => [score.opportunityId, score]),
    );
    const savedIds = await this.repository.getSavedOpportunityIds(
      userId,
      response.items.map((row) => row.id),
    );
    const items = normalized
      .map(({ row }) => {
        const publicRow = { ...row };
        delete publicRow.raw;
        delete publicRow.contact_email;
        delete publicRow.description;
        const score = aiById.get(row.id) ?? baseline.get(row.id)!;
        return {
          ...publicRow,
          job_type: row.job_type ?? 'external',
          is_active: row.is_active ?? true,
          is_saved: savedIds.has(row.id),
          matchScore: score,
        };
      })
      .sort((a, b) => b.matchScore.score - a.matchScore.score);
    return {
      items,
      totalCount: response.totalCount,
      page: response.page,
      pageSize: response.pageSize,
    };
  }

  private toNormalized(row: OpportunityRow) {
    return {
      sourceKey: row.source_key,
      externalId: row.external_id,
      jobType: row.job_type ?? 'external',
      sourceUrl: row.source_url,
      title: row.title,
      companyName: row.company_name,
      location: row.location,
      descriptionExcerpt: row.description_excerpt ?? row.description ?? null,
      workMode: (row.work_mode ?? 'unknown') as WorkMode,
      employmentType: (row.employment_type ?? 'unknown') as EmploymentType,
      seniority: row.seniority,
      categories: row.categories ?? [],
      remoteRegions: row.remote_regions ?? [],
      salaryMin: row.salary_min,
      salaryMax: row.salary_max,
      salaryCurrency: row.salary_currency,
      salaryPeriod: (row.salary_period ?? 'unknown') as SalaryPeriod,
      status: (row.status ?? 'unknown') as OpportunityStatus,
      publishedAt: row.published_at,
      deadline: row.deadline,
      applyUrl: row.apply_url,
      raw: {},
    };
  }

  getAvailableSources(): string[] {
    return Array.from(this.adapters.keys());
  }

  async syncAllSources(): Promise<{
    message: string;
    results: Record<string, 'success' | 'failed'>;
  }> {
    const sources = [
      'himalayas',
      'skillzdunya',
      'remotive',
      'jobicy',
      'remoteok',
      'arbeitnow',
    ];
    const results: Record<string, 'success' | 'failed'> = {};

    console.log('[n8n Sync] Starting sync for all sources...');
    for (const sourceKey of sources) {
      try {
        const result = await this.sync(sourceKey, { keywords: 'software' });
        results[sourceKey] = result.sourceError ? 'failed' : 'success';
      } catch (error) {
        results[sourceKey] = 'failed';
        this.logger.warn(
          `[n8n Sync] ${sourceKey} failed: ${(error as Error).message}`,
        );
      }
    }
    console.log('[n8n Sync] Finished');

    return { message: 'Sync complete', results };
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

    this.logger.log(
      `sync start: source=${sourceKey} criteria=${JSON.stringify(criteria)}`,
    );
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
    await this.repository.markStaleEmployerPosts();
    const result = await this.repository.list(filters);
    return {
      ...result,
      items: result.items.map((row) => {
        const publicRow = { ...row };
        delete publicRow.raw;
        delete publicRow.contact_email;
        delete publicRow.description;
        return {
          ...publicRow,
          job_type: row.job_type ?? 'external',
          is_active: row.is_active ?? true,
        };
      }),
    };
  }

  async getById(id: string): Promise<Omit<OpportunityRow, 'raw'>> {
    const item = await this.repository.findById(id);
    if (!item) {
      throw new NotFoundException(`Opportunity '${id}' not found`);
    }
    const publicItem = { ...item };
    delete publicItem.raw;
    if (
      item.job_type === 'employer_posted' &&
      (!item.is_active || item.status === 'closed')
    ) {
      delete publicItem.contact_email;
    }
    return publicItem;
  }
}
