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
}

export interface ListFilters {
  sourceKey?: string;
  status?: OpportunityStatus;
  remoteRegion?: string;
  q?: string;
  page?: number;
  pageSize?: number;
  jobType?: OpportunityJobType;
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

  /**
   * Fetch the fields used by rankers from public.profiles.
   * Returns an empty profile rather than throwing so ranking still works
   * for users who haven't filled out their profile yet.
   */
  async getUserProfile(userId: string): Promise<UserRankingProfile> {
    const client = this.supabaseService.getAdminClient();
    const { data, error } = await client
      .from('profiles')
      .select('skills, headline, location, bio')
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
      headline?: string | null;
      location?: string | null;
      bio?: string | null;
    };
    return {
      skills: profile.skills ?? [],
      targetRoles: profile.headline ? [profile.headline] : [],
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
      .neq('status', 'closed')
      .order('last_seen_at', { ascending: false })
      .range(from, to);

    if (filters.sourceKey) query = query.eq('source_key', filters.sourceKey);
    if (filters.status) query = query.eq('status', filters.status);
    if (filters.jobType) query = query.eq('job_type', filters.jobType);
    if (filters.remoteRegion) {
      query = query.contains('remote_regions', [filters.remoteRegion]);
    }
    if (filters.q) {
      query = query.or(
        `title.ilike.%${filters.q}%,company_name.ilike.%${filters.q}%`,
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
