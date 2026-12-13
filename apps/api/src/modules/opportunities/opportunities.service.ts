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
  ) {
    await this.repository.markStaleEmployerPosts();
    const response =
      typeof this.repository.listForRanking === 'function'
        ? await this.repository.listForRanking(userId, {
            ...filters,
            minMatchScore: Math.max(20, filters.minMatchScore ?? 0),
          })
        : await this.repository.list(filters);
    const minimumScore = Math.max(20, filters.minMatchScore ?? 0);
    const allItems = response.items
      .map((row) => {
        const publicRow = { ...row };
        delete publicRow.raw;
        delete publicRow.contact_email;
        delete publicRow.description;
        return {
          ...publicRow,
          job_type: row.job_type ?? 'external',
          is_active: row.is_active ?? true,
          matchScore: {
            opportunityId: row.id,
            score: row.match_score ?? 0,
            reasons: row.match_reasons ?? [],
            method: 'saved',
          },
        };
      })
      .filter((item) => item.matchScore.score >= minimumScore)
      .sort((a, b) => b.matchScore.score - a.matchScore.score);
    const totalCount = response.totalCount;
    const page = Math.max(1, filters.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));
    const items = allItems;
    const savedIds = await this.repository.getSavedOpportunityIds(
      userId,
      items.map((item) => item.id),
    );
    const itemsWithSavedState = items.map((item) => ({
      ...item,
      is_saved: savedIds.has(item.id),
    }));
    return {
      items: itemsWithSavedState,
      totalCount,
      page,
      pageSize,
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
    userId?: string,
  ): Promise<SyncResponse> {
    const settings = await this.repository.getPlatformSettings();
    if (settings.enabledSources[sourceKey] === false) {
      return {
        sourceKey,
        itemsFetched: 0,
        itemsInserted: 0,
        itemsUpdated: 0,
        fetchedAt: new Date().toISOString(),
        sourceError: { code: 'source_disabled', message: `The ${sourceKey} source is disabled by platform settings.` },
      };
    }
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

    const originalCount = result.page.items.length;
    let limitedItems = result.page.items.slice(0, settings.maxJobsPerSync);
    let ruleScores: ReturnType<RuleBasedRankerService['score']>[] = [];
    if (userId && limitedItems.length) {
      const profile = await this.repository.getUserProfile(userId);
      const jobs = limitedItems.map((item) => ({
        ...item,
        externalId: item.externalId,
      }));
      ruleScores = jobs.map((job) =>
        this.ruleBasedRanker.score(profile, job),
      );
      const relevantIndexes = ruleScores
        .map((score, index) => (score.score > 0 ? index : -1))
        .filter((index) => index >= 0);
      const filteredCount = jobs.length - relevantIndexes.length;
      this.logger.log(
        `[Sync] Filtered out ${filteredCount} irrelevant jobs (score 0)`,
      );
      limitedItems = relevantIndexes.map((index) => limitedItems[index]);
      ruleScores = relevantIndexes.map((index) => ruleScores[index]);
    }
    this.logger.log(
      `[Sync] Source=${sourceKey} fetched=${originalCount}, keeping=${limitedItems.length}`,
    );
    const upsert = await this.repository.upsertMany(limitedItems);
    if (userId && limitedItems.length) {
      const profile = await this.repository.getUserProfile(userId);
      const jobs = limitedItems;
      const candidates = ruleScores
        .filter((score) => score.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 20);
      const aiJobs = jobs.filter((job) =>
        candidates.some((score) => score.opportunityId === job.externalId),
      );
      let aiScores: Awaited<ReturnType<AiRankerService['scoreBatch']>> = [];
      try {
        aiScores = await this.aiRanker.scoreBatch(profile, aiJobs);
      } catch (error) {
        this.logger.warn(`AI scoring during sync failed: ${(error as Error).message}`);
      }
      const aiById = new Map(aiScores.map((score) => [score.opportunityId, score]));
      await this.repository.saveMatchScores(
        userId,
        sourceKey,
        jobs.map((job, index) => {
          const baseline = ruleScores[index];
          const ai = aiById.get(job.externalId);
          return {
            externalId: job.externalId,
            score: ai?.score ?? baseline.score,
            reasons: (ai?.reasons ?? baseline.reasons).map((reason) =>
              typeof reason === 'string' ? reason : reason.detail,
            ),
            method: ai?.method ?? baseline.method,
          };
        }),
      );
    }
    this.logger.log(
      `sync ok: source=${sourceKey} fetched=${originalCount} keeping=${limitedItems.length} inserted=${upsert.inserted} updated=${upsert.updated}`,
    );

    return {
      sourceKey,
      itemsFetched: limitedItems.length,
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
