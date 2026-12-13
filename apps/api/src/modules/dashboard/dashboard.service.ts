import { Injectable, Logger } from '@nestjs/common';
import type {
  EmploymentType,
  NormalizedOpportunity,
  OpportunityStatus,
  SalaryPeriod,
  UserRankingProfile,
  WorkMode,
} from '@outsauce/shared';
import { SupabaseService } from '../../supabase/supabase.service';
import { RuleBasedRankerService } from '../opportunities/ranking/rule-based-ranker.service';
import type { OpportunityRow } from '../opportunities/opportunities.repository';

export type DashboardRole = 'job_seeker' | 'employer' | 'admin';

export interface JobSeekerStats {
  role: 'job_seeker';
  totalOpportunities: number;
  highMatches: number;
  savedJobs: number;
  profileCompletion: number;
}

export interface EmployerStats {
  role: 'employer';
  activeJobs: number;
  totalApplicants: number;
  shortlisted: number;
  profileViews: number;
}

export interface AdminRecentUser {
  id: string;
  email: string | null;
  full_name: string | null;
  user_type: string | null;
  created_at: string;
}

export interface AdminStats {
  role: 'admin';
  totalUsers: number;
  totalJobsSynced: number;
  activeEmployers: number;
  systemHealth: string;
  recentUsers: AdminRecentUser[];
}

export type DashboardStatsResponse = JobSeekerStats | EmployerStats | AdminStats;

@Injectable()
export class DashboardService {
  private readonly logger = new Logger(DashboardService.name);

  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly ruleBasedRanker: RuleBasedRankerService,
  ) {}

  async getStats(
    userId: string,
    userMetadata?: Record<string, unknown>,
  ): Promise<DashboardStatsResponse> {
    const client = this.supabaseService.getAdminClient();
    const { data: profileData } = await client
      .from('profiles')
      .select(
        'id, full_name, headline, location, bio, skills, target_roles, user_type, is_admin, extracted_skills, cv_last_uploaded_at',
      )
      .eq('id', userId)
      .maybeSingle();

    const profile = (profileData ?? null) as {
      id?: string;
      full_name?: string | null;
      headline?: string | null;
      location?: string | null;
      bio?: string | null;
      skills?: string[] | null;
      target_roles?: string[] | null;
      user_type?: string | null;
      is_admin?: boolean | null;
      extracted_skills?: string[] | null;
      cv_last_uploaded_at?: string | null;
    } | null;

    const metadataRole =
      typeof userMetadata?.role === 'string' ? userMetadata.role : undefined;

    if (profile?.is_admin === true || metadataRole === 'admin') {
      return this.getAdminStats();
    }

    if (profile?.user_type === 'employer' || metadataRole === 'employer') {
      return this.getEmployerStats(userId);
    }

    return this.getJobSeekerStats(userId, profile);
  }

  private async getJobSeekerStats(
    userId: string,
    profile: {
      full_name?: string | null;
      headline?: string | null;
      location?: string | null;
      bio?: string | null;
      skills?: string[] | null;
      target_roles?: string[] | null;
      extracted_skills?: string[] | null;
      cv_last_uploaded_at?: string | null;
    } | null,
  ): Promise<JobSeekerStats> {
    const client = this.supabaseService.getAdminClient();

    const [
      { count: totalOpportunities },
      { count: savedJobs },
      { data: activeRows },
    ] = await Promise.all([
      client
        .from('opportunities')
        .select('*', { count: 'exact', head: true })
        .eq('is_active', true)
        .neq('status', 'closed'),
      client
        .from('saved_opportunities')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId),
      client
        .from('opportunities')
        .select(
          'id, source_key, external_id, source_url, title, company_name, location, description_excerpt, work_mode, employment_type, seniority, categories, remote_regions, salary_min, salary_max, salary_currency, salary_period, status, published_at, deadline, apply_url, job_type',
        )
        .eq('is_active', true)
        .neq('status', 'closed')
        .limit(500),
    ]);

    const rankingProfile: UserRankingProfile = {
      skills: profile?.skills ?? [],
      targetRoles: profile?.target_roles ?? [],
      location: profile?.location ?? null,
      bio: profile?.bio ?? null,
    };

    const rows = (activeRows ?? []) as OpportunityRow[];
    const highMatches = rows.reduce((count, row) => {
      const normalized: NormalizedOpportunity = {
        sourceKey: row.source_key,
        externalId: row.id,
        jobType: row.job_type ?? 'external',
        sourceUrl: row.source_url,
        title: row.title,
        companyName: row.company_name,
        location: row.location,
        descriptionExcerpt: row.description_excerpt ?? null,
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
      const result = this.ruleBasedRanker.score(rankingProfile, normalized);
      return result.score >= 70 ? count + 1 : count;
    }, 0);

    const completionChecks = [
      Boolean(profile?.full_name?.trim()),
      Boolean(profile?.headline?.trim()),
      Boolean(profile?.location?.trim()),
      Boolean(profile?.skills && profile.skills.length > 0),
      Boolean(profile?.target_roles && profile.target_roles.length > 0),
      Boolean(
        profile?.bio?.trim() ||
          profile?.cv_last_uploaded_at ||
          (profile?.extracted_skills && profile.extracted_skills.length > 0),
      ),
    ];
    const completedCount = completionChecks.filter(Boolean).length;
    const profileCompletion = Math.round(
      (completedCount / completionChecks.length) * 100,
    );

    return {
      role: 'job_seeker',
      totalOpportunities: totalOpportunities ?? 0,
      highMatches,
      savedJobs: savedJobs ?? 0,
      profileCompletion,
    };
  }

  private async getEmployerStats(userId: string): Promise<EmployerStats> {
    const client = this.supabaseService.getAdminClient();

    const { count: activeJobs } = await client
      .from('opportunities')
      .select('*', { count: 'exact', head: true })
      .eq('employer_id', userId)
      .eq('job_type', 'employer_posted')
      .eq('is_active', true)
      .neq('status', 'closed');

    const totalApplicants = await this.safeCount(
      client
        .from('applications')
        .select('*', { count: 'exact', head: true })
        .eq('employer_id', userId),
    );

    const shortlisted = await this.safeCount(
      client
        .from('applications')
        .select('*', { count: 'exact', head: true })
        .eq('employer_id', userId)
        .eq('status', 'shortlisted'),
    );

    const profileViews = await this.safeCount(
      client
        .from('employer_profile_views')
        .select('*', { count: 'exact', head: true })
        .eq('employer_id', userId),
    );

    return {
      role: 'employer',
      activeJobs: activeJobs ?? 0,
      totalApplicants,
      shortlisted,
      profileViews,
    };
  }

  private async getAdminStats(): Promise<AdminStats> {
    const client = this.supabaseService.getAdminClient();

    const [
      { count: totalUsers },
      { count: totalJobsSynced },
      { count: activeEmployers },
      { data: recentUsers },
    ] = await Promise.all([
      client.from('profiles').select('*', { count: 'exact', head: true }),
      client.from('opportunities').select('*', { count: 'exact', head: true }),
      client
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('user_type', 'employer'),
      client
        .from('profiles')
        .select('id, email, full_name, user_type, created_at')
        .order('created_at', { ascending: false })
        .limit(5),
    ]);

    return {
      role: 'admin',
      totalUsers: totalUsers ?? 0,
      totalJobsSynced: totalJobsSynced ?? 0,
      activeEmployers: activeEmployers ?? 0,
      systemHealth: '99.9%',
      recentUsers: (recentUsers ?? []) as AdminRecentUser[],
    };
  }

  private async safeCount(
    query: PromiseLike<{ count: number | null; error: { message: string } | null }>,
  ): Promise<number> {
    try {
      const { count, error } = await query;
      if (error) {
        this.logger.debug(`Optional stats query skipped: ${error.message}`);
        return 0;
      }
      return count ?? 0;
    } catch {
      return 0;
    }
  }
}
