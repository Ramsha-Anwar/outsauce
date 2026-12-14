/**
 * PR-06 domain types — source-agnostic job opportunity model + adapter contract.
 * See docs/PROJECT_KNOWLEDGE.md for the current domain and data-flow overview.
 */

// ---------------------------------------------------------------------------
// Enums (string unions)
// ---------------------------------------------------------------------------

export type OpportunityStatus = "open" | "stale" | "closed" | "unknown";

export type OpportunityJobType = "external" | "employer_posted";

export type WorkMode = "remote" | "onsite" | "hybrid" | "unknown";

export type EmploymentType =
  | "full_time"
  | "part_time"
  | "contract"
  | "internship"
  | "temporary"
  | "unknown";

export type SalaryPeriod =
  | "annual"
  | "monthly"
  | "hourly"
  | "daily"
  | "unknown";

/** Public opportunity shape returned by the API feed and saved jobs endpoints. */
export interface Opportunity {
  id: string;
  source_key: string;
  external_id: string;
  source_url: string;
  title: string;
  company_name: string | null;
  location: string | null;
  description_excerpt: string | null;
  work_mode: WorkMode;
  employment_type: EmploymentType;
  seniority: string | null;
  categories: string[];
  remote_regions: string[];
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string | null;
  salary_period: SalaryPeriod;
  status: OpportunityStatus;
  published_at: string | null;
  deadline: string | null;
  apply_url: string | null;
  job_type: OpportunityJobType;
  is_saved?: boolean;
  is_active?: boolean;
  matchScore?: {
    opportunityId: string;
    score: number;
    reasons: Array<{ field: string; detail: string; weight: number }>;
    method: "rule_based" | "ai" | "fallback";
    modelVersion: string;
    scoredAt: string;
  } | null;
}

export interface SavedOpportunityItem {
  id: string;
  saved_at: string;
  notes: string | null;
  opportunity: Opportunity;
}

export interface SavedOpportunitiesResponse {
  items: SavedOpportunityItem[];
  totalCount: number;
  page: number;
  pageSize: number;
}

// ---------------------------------------------------------------------------
// Normalized opportunity (source-agnostic)
// ---------------------------------------------------------------------------

/**
 * Canonical, source-agnostic job opportunity record.
 *
 * Every adapter must map its source payload into this shape before persistence.
 * Rule: if the source does not provide a field, it is `null` or `'unknown'`.
 * Never inferred, never fabricated.
 */
export interface NormalizedOpportunity {
  // Identity
  sourceKey: string; // e.g. 'himalayas' | 'skillzdunya'
  externalId: string; // source-native identifier, unique per source
  jobType?: OpportunityJobType;
  sourceUrl: string; // canonical listing URL on the source

  // Core content
  title: string;
  companyName: string | null;
  location: string | null; // display string; full eligibility in remoteRegions
  descriptionExcerpt: string | null;

  // Classification
  workMode: WorkMode;
  employmentType: EmploymentType;
  seniority: string | null;
  categories: string[];

  // Eligibility (profile-aware matching)
  // Full list of countries/regions the role accepts. Empty = unknown/global.
  remoteRegions: string[];

  // Compensation
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryPeriod: SalaryPeriod;

  // Status & lifecycle
  status: OpportunityStatus;
  publishedAt: string | null; // ISO 8601
  deadline: string | null; // ISO 8601

  // Application
  applyUrl: string | null;

  // Provenance (audit only, never user-facing)
  raw: unknown;
}

// ---------------------------------------------------------------------------
// Adapter contract
// ---------------------------------------------------------------------------

export interface SearchCriteria {
  keywords?: string; // free-text query
  location?: string; // city/country filter
  category?: string; // source-specific category if supported
  limit?: number; // per-page; clamped to source max
  page?: number; // 1-based
}

export interface SourcePage {
  items: NormalizedOpportunity[];
  nextPage: number | null; // null means no more pages
  totalCount: number | null; // if source reports it
  fetchedAt: string; // ISO 8601, when the fetch completed
  rawResponse: unknown; // for audit / debugging, not persisted
}

export type SourceResult =
  | { ok: true; page: SourcePage }
  | { ok: false; error: SourceError };

export interface SourceError {
  sourceKey: string;
  code: "network" | "http" | "parse" | "rate_limit" | "timeout" | "unknown";
  message: string;
  httpStatus?: number;
  retryAfterMs?: number;
}

/**
 * Contract every job source adapter must implement.
 *
 * Error handling: adapters NEVER throw for expected failures. They return
 * `{ ok: false, error }`. Throwing is reserved for programmer errors only.
 */
export interface OpportunitySourceAdapter {
  readonly sourceKey: string;
  readonly displayName: string;

  search(criteria: SearchCriteria): Promise<SourceResult>;

  /**
   * Called by search() internally; exposed for unit tests.
   * Returns null if the item cannot be normalized (skipped, not thrown).
   */
  normalize(item: unknown): NormalizedOpportunity | null;
}
