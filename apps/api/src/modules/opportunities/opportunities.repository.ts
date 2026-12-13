import { Injectable, Logger } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  NormalizedOpportunity,
  OpportunityStatus,
  OpportunityJobType,
  EmploymentType,
  WorkMode,
  SalaryPeriod,
  UserRankingProfile,
} from '@outsauce/shared';
import { SupabaseService } from '../../supabase/supabase.service';
import { DEFAULT_PLATFORM_SETTINGS, normalizePlatformSettings } from '../admin/platform-settings';

export interface OpportunityRow {
  id: string;
  source_key: string;
  external_id: string;
  source_url: string;
  title: string;
  company_name: string | null;
  location: string | null;
  description_excerpt: string | null;
  work_mode: string;
  employment_type: string;
  seniority: string | null;
  categories: string[];
  remote_regions: string[];
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string | null;
  salary_period: string;
  status: string;
  published_at: string | null;
  deadline: string | null;
  apply_url: string | null;
  first_seen_at: string;
  last_seen_at: string;
  last_checked_at: string;
  raw: unknown;
  created_at: string;
  updated_at: string;
  job_type?: OpportunityJobType;
  employer_id?: string | null;
  contact_email?: string | null;
  description?: string | null;
  is_active?: boolean;
  match_score?: number | null;
  match_reasons?: string[] | null;
}

export interface ListFilters {
  sourceKey?: string;
  status?: OpportunityStatus;
  remoteRegion?: string;
  q?: string;
  page?: number;
  pageSize?: number;
  jobType?: OpportunityJobType;
  minMatchScore?: number;
}

export interface ListResult {
  items: OpportunityRow[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface UpsertResult {
  inserted: number;
  updated: number;
  total: number;
}

/**
 * Convert a persisted DB row (snake_case) back into the canonical
 * NormalizedOpportunity shape (camelCase) expected by rankers.
 *
 * Without this, rankers receive `undefined` for every camelCase field
 * (externalId, descriptionExcerpt, workMode, publishedAt, salaryMin, ...).
 */
export function rowToNormalized(row: OpportunityRow): NormalizedOpportunity {
  return {
    sourceKey: row.source_key,
    externalId: row.external_id,
    jobType: row.job_type ?? 'external',
    sourceUrl: row.source_url,
    title: row.title,
    companyName: row.company_name,
    location: row.location,
    descriptionExcerpt: row.description_excerpt ?? row.description ?? null,
    workMode: (row.work_mode as WorkMode) ?? 'unknown',
    employmentType: (row.employment_type as EmploymentType) ?? 'unknown',
    seniority: row.seniority,
    categories: row.categories ?? [],
    remoteRegions: row.remote_regions ?? [],
    salaryMin: row.salary_min,
    salaryMax: row.salary_max,
    salaryCurrency: row.salary_currency,
    salaryPeriod: (row.salary_period as SalaryPeriod) ?? 'unknown',
    status: (row.status as OpportunityStatus) ?? 'unknown',
    publishedAt: row.published_at,
    deadline: row.deadline,
    applyUrl: row.apply_url,
    raw: row.raw,
  };
}

@Injectable()
export class OpportunitiesRepository {
  private readonly logger = new Logger(OpportunitiesRepository.name);

  constructor(private readonly supabaseService: SupabaseService) {}

  async getPlatformSettings() {
    const { data, error } = await this.supabaseService
      .getAdminClient()
      .from('admin_platform_settings')
      .select('settings')
      .eq('id', 'global')
      .maybeSingle();
    if (error) {
      this.logger.warn(`Could not load platform settings; using defaults: ${error.message}`);
      return DEFAULT_PLATFORM_SETTINGS;
    }
    return normalizePlatformSettings(data?.settings);
  }

  /**
   * Fetch the fields used by rankers from public.profiles.
   * Returns an empty profile rather than throwing so ranking still works
   * for users who haven't filled out their profile yet.
   */
  async getUserProfile(userId: string): Promise<UserRankingProfile> {
    const client = this.supabaseService.getAdminClient();
    const { data, error } = await client
      .from('profiles')
      .select('skills, target_roles, headline, location, bio')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      this.logger.error(
        `getUserProfile failed for ${userId}: ${error.message}`,
      );
      return { skills: [], targetRoles: [], location: null, bio: null };
    }

    if (!data) {
      return { skills: [], targetRoles: [], location: null, bio: null };
    }

    const profile = data as {
      skills?: string[] | null;
      target_roles?: string[] | null;
      headline?: string | null;
      location?: string | null;
      bio?: string | null;
    };
    return {
      skills: profile.skills ?? [],
      targetRoles: profile.target_roles ?? [],
      location: profile.location ?? null,
      bio: profile.bio ?? null,
    };
  }

  async upsertMany(items: NormalizedOpportunity[]): Promise<UpsertResult> {
    if (items.length === 0) {
      return { inserted: 0, updated: 0, total: 0 };
    }

    const client = this.supabaseService.getAdminClient();
    const now = new Date().toISOString();

    const sourceKeys = [...new Set(items.map((i) => i.sourceKey))];
    const externalIds = items.map((i) => i.externalId);

    const existingKeys = new Set<string>();
    const chunkSize = 20;

    for (let i = 0; i < externalIds.length; i += chunkSize) {
      const chunk = externalIds.slice(i, i + chunkSize);
      const { data: existing, error: selectError } = await client
        .from('opportunities')
        .select('source_key, external_id')
        .in('source_key', sourceKeys)
        .in('external_id', chunk);

      if (selectError) {
        this.logger.error(`upsertMany select failed: ${selectError.message}`);
        throw new Error(
          `Failed to query existing opportunities: ${selectError.message}`,
        );
      }

      (existing ?? []).forEach((r) =>
        existingKeys.add(`${r.source_key}::${r.external_id}`),
      );
    }

    let insertedCount = 0;
    let updatedCount = 0;

    const rows = items.map((item) => {
      const key = `${item.sourceKey}::${item.externalId}`;
      if (existingKeys.has(key)) updatedCount++;
      else insertedCount++;

      return {
        source_key: item.sourceKey,
        external_id: item.externalId,
        source_url: item.sourceUrl,
        title: item.title,
        company_name: item.companyName,
        location: item.location,
        description_excerpt: item.descriptionExcerpt,
        work_mode: item.workMode,
        employment_type: item.employmentType,
        seniority: item.seniority,
        categories: item.categories,
        remote_regions: item.remoteRegions,
        salary_min: item.salaryMin,
        salary_max: item.salaryMax,
        salary_currency: item.salaryCurrency,
        salary_period: item.salaryPeriod,
        status: item.status,
        published_at: item.publishedAt,
        deadline: item.deadline,
        apply_url: item.applyUrl,
        job_type: 'external',
        employer_id: null,
        contact_email: null,
        description: null,
        is_active: item.status !== 'closed',
        last_seen_at: now,
        last_checked_at: now,
        raw: item.raw,
      };
    });

    const { error: upsertError } = await client
      .from('opportunities')
      .upsert(rows, {
        onConflict: 'source_key,external_id',
        ignoreDuplicates: false,
      });

    if (upsertError) {
      this.logger.error(`upsertMany upsert failed: ${upsertError.message}`);
      throw new Error(`Failed to upsert opportunities: ${upsertError.message}`);
    }

    return {
      inserted: insertedCount,
      updated: updatedCount,
      total: items.length,
    };
  }

  async list(filters: ListFilters): Promise<ListResult> {
    const client = this.supabaseService.getAdminClient();
    const page = Math.max(1, filters.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    let query = client
      .from('opportunities')
      .select('*', { count: 'exact' })
      .eq('is_active', true)
      .order('last_seen_at', { ascending: false })
      .range(from, to);

    if (filters.sourceKey) query = query.eq('source_key', filters.sourceKey);
    if (filters.status) query = query.eq('status', filters.status);
    else query = query.neq('status', 'closed');
    if (filters.jobType) query = query.eq('job_type', filters.jobType);
    if (filters.remoteRegion) {
      query = query.contains('remote_regions', [filters.remoteRegion]);
    }
    const searchTerm = filters.q?.trim();
    if (searchTerm) {
      query = query.or(
        `title.ilike.%${searchTerm}%,company_name.ilike.%${searchTerm}%,description_excerpt.ilike.%${searchTerm}%`,
      );
    }

    const { data, error, count } = await query;

    if (error) {
      this.logger.error(`list failed: ${error.message}`);
      throw new Error(`Failed to list opportunities: ${error.message}`);
    }

    return {
      items: (data ?? []) as OpportunityRow[],
      totalCount: count ?? 0,
      page,
      pageSize,
    };
  }

  /** Fetch one ranked page and join its previously saved, user-specific scores. */
  async listForRanking(
    userId: string,
    filters: ListFilters,
  ): Promise<ListResult> {
    if (filters.minMatchScore !== undefined) {
      const pageSize = 100;
      const first = await this.listForRanking(userId, {
        ...filters,
        page: 1,
        pageSize,
        minMatchScore: undefined,
      });
      const matching = first.items.filter(
        (row) => (row.match_score ?? -1) >= filters.minMatchScore!,
      );
      const pageCount = Math.ceil(first.totalCount / pageSize);
      for (let nextPage = 2; nextPage <= pageCount; nextPage += 1) {
        const result = await this.listForRanking(userId, {
          ...filters,
          page: nextPage,
          pageSize,
          minMatchScore: undefined,
        });
        matching.push(
          ...result.items.filter(
            (row) => (row.match_score ?? -1) >= filters.minMatchScore!,
          ),
        );
      }
      matching.sort((a, b) => (b.match_score ?? -1) - (a.match_score ?? -1));
      const page = Math.max(1, filters.page ?? 1);
      const requestedPageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));
      const start = (page - 1) * requestedPageSize;
      return {
        items: matching.slice(start, start + requestedPageSize),
        totalCount: matching.length,
        page,
        pageSize: requestedPageSize,
      };
    }
    const client = this.supabaseService.getAdminClient();
    const page = Math.max(1, filters.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    let query = client
      .from('opportunities')
      .select('*', { count: 'exact' })
      .eq('is_active', true)
      .order('last_seen_at', { ascending: false })
      .range(from, to);
    if (filters.sourceKey) query = query.eq('source_key', filters.sourceKey);
    if (filters.status) query = query.eq('status', filters.status);
    else query = query.neq('status', 'closed');
    if (filters.jobType) query = query.eq('job_type', filters.jobType);
    const term = filters.q?.trim();
    if (term) {
      query = query.or(
        `title.ilike.%${term}%,company_name.ilike.%${term}%,description_excerpt.ilike.%${term}%`,
      );
    }

    const { data, error, count } = await query;
    if (error) {
      this.logger.error(`listForRanking failed: ${error.message}`);
      throw new Error(`Failed to list ranked opportunities: ${error.message}`);
    }
    let rows = (data ?? []) as OpportunityRow[];
    const scoreResult = rows.length
      ? await client
          .from('match_scores')
          .select('opportunity_id, score, reasons')
          .eq('user_id', userId)
          .in('opportunity_id', rows.map((row) => row.id))
      : { data: [], error: null };
    if (scoreResult.error) {
      this.logger.error(`listForRanking scores failed: ${scoreResult.error.message}`);
      throw new Error('Failed to load saved opportunity scores.');
    }
    const scores = new Map(
      (scoreResult.data ?? []).map((score) => [score.opportunity_id, score]),
    );
    const items = rows
      .map((row) => {
        const score = scores.get(row.id);
        return {
          ...row,
          match_score: score?.score ?? null,
          match_reasons: score?.reasons ?? [],
        };
      })
      .filter(
        (row) =>
          filters.minMatchScore === undefined ||
          (row.match_score ?? -1) >= filters.minMatchScore,
      )
      .sort((a, b) => (b.match_score ?? -1) - (a.match_score ?? -1));
    return { items, totalCount: count ?? 0, page, pageSize };
  }

  async findById(id: string): Promise<OpportunityRow | null> {
    const client: SupabaseClient = this.supabaseService.getAdminClient();
    const { data, error } = (await client
      .from('opportunities')
      .select('*')
      .eq('id', id)
      .maybeSingle()) as unknown as {
      data: OpportunityRow | null;
      error: { message: string } | null;
    };

    if (error) {
      this.logger.error(`findById failed: ${error.message}`);
      throw new Error(`Failed to fetch opportunity: ${error.message}`);
    }

    return data;
  }

  async getSavedOpportunityIds(
    userId: string,
    opportunityIds: string[],
  ): Promise<Set<string>> {
    if (opportunityIds.length === 0) return new Set();
    const { data, error } = (await this.supabaseService
      .getAdminClient()
      .from('saved_opportunities')
      .select('opportunity_id')
      .eq('user_id', userId)
      .in('opportunity_id', opportunityIds)) as unknown as {
      data: Array<{ opportunity_id: string }> | null;
      error: { message: string } | null;
    };
    if (error) {
      this.logger.error(`getSavedOpportunityIds failed: ${error.message}`);
      throw new Error('Could not load saved opportunity state.');
    }
    return new Set((data ?? []).map((row) => row.opportunity_id));
  }

  async saveMatchScores(
    userId: string,
    sourceKey: string,
    scores: Array<{ externalId: string; score: number; reasons: string[]; method: string }>,
  ): Promise<void> {
    if (!scores.length) return;
    const client = this.supabaseService.getAdminClient();
    const { data: opportunities, error: lookupError } = await client
      .from('opportunities')
      .select('id, external_id')
      .eq('source_key', sourceKey)
      .in('external_id', scores.map((score) => score.externalId));
    if (lookupError) throw new Error('Failed to find synced opportunities.');
    const opportunityIds = new Map(
      (opportunities ?? []).map((row) => [row.external_id, row.id]),
    );
    const { error } = await client.from('match_scores').upsert(
      scores.flatMap((score) => {
        const opportunityId = opportunityIds.get(score.externalId);
        return opportunityId ? [{
          user_id: userId,
          opportunity_id: opportunityId,
          score: score.score,
          reasons: score.reasons,
          scoring_method: score.method,
          scored_at: new Date().toISOString(),
        }] : [];
      }),
        { onConflict: 'user_id,opportunity_id' },
      );
    if (error) {
      this.logger.error(`saveMatchScores failed: ${error.message}`);
      throw new Error('Failed to save opportunity match scores.');
    }
  }

  async markStaleEmployerPosts(): Promise<number> {
    const { data, error } = (await this.supabaseService
      .getAdminClient()
      .rpc('mark_stale_employer_opportunities')) as unknown as {
      data: number | null;
      error: { message: string } | null;
    };
    if (error) {
      this.logger.error(`markStaleEmployerPosts failed: ${error.message}`);
      throw new Error('Could not update stale employer posts.');
    }
    return Number(data ?? 0);
  }
}
