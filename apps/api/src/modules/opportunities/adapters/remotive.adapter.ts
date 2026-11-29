import type {
  NormalizedOpportunity,
  OpportunitySourceAdapter,
  SearchCriteria,
  SourceError,
  SourcePage,
  SourceResult,
} from '@outsauce/shared';

const REMOTIVE_URL = 'https://remotive.com/api/remote-jobs';
const DEFAULT_THROTTLE_MS = 2000;
const DEFAULT_TIMEOUT_MS = 10000;

export interface RemotiveAdapterOptions {
  throttleMs?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

export class RemotiveAdapter implements OpportunitySourceAdapter {
  readonly sourceKey = 'remotive';
  readonly displayName = 'Remotive';

  private readonly throttleMs: number;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly now: () => number;
  private lastRequestAt = 0;

  constructor(options: RemotiveAdapterOptions = {}) {
    this.throttleMs = options.throttleMs ?? DEFAULT_THROTTLE_MS;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.sleep = options.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.now = options.now ?? (() => Date.now());
  }

  async search(criteria: SearchCriteria): Promise<SourceResult> {
    await this.throttle();

    const params = new URLSearchParams();
    if (criteria.keywords) params.set('search', criteria.keywords);
    // Remotive limit is max 100, we use 20 to keep it fast
    params.set('limit', String(Math.min(criteria.limit ?? 20, 100))); 

    const url = `${REMOTIVE_URL}?${params.toString()}`;

    let response: Response;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        response = await this.fetchImpl(url, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      return { ok: false, error: { sourceKey: this.sourceKey, code: isAbort ? 'timeout' : 'network', message: 'Failed to fetch Remotive' } };
    }

    if (!response.ok) {
      return { ok: false, error: { sourceKey: this.sourceKey, code: response.status === 429 ? 'rate_limit' : 'http', message: `HTTP ${response.status}`, httpStatus: response.status } };
    }

    const json: any = await response.json().catch(() => null);
    if (!json || !Array.isArray(json.jobs)) {
      return { ok: false, error: { sourceKey: this.sourceKey, code: 'parse', message: 'Invalid JSON structure' } };
    }

    const items = json.jobs.map((j: any) => this.normalize(j)).filter(Boolean) as NormalizedOpportunity[];

    return {
      ok: true,
      page: {
        items,
        nextPage: null, // Remotive doesn't support traditional pagination in this endpoint
        totalCount: json['job-count'] ?? items.length,
        fetchedAt: new Date().toISOString(),
        rawResponse: json,
      },
    };
  }

  normalize(item: unknown): NormalizedOpportunity | null {
    if (!item || typeof item !== 'object') return null;
    const raw = item as any;

    if (!raw.id || !raw.title || !raw.url) return null;

    return {
      sourceKey: this.sourceKey,
      externalId: String(raw.id),
      sourceUrl: raw.url,
      title: raw.title,
      companyName: raw.company_name || null,
      location: raw.candidate_required_location || 'Remote',
      descriptionExcerpt: raw.description ? raw.description.replace(/<[^>]+>/g, '').substring(0, 200) + '...' : null,
      workMode: 'remote',
      employmentType: raw.job_type ? raw.job_type.replace('_', ' ').toLowerCase() === 'full time' ? 'full_time' : 'unknown' : 'unknown',
      seniority: null,
      categories: [raw.category].filter(Boolean),
      remoteRegions: ['Worldwide'], // Remotive is global unless specified
      salaryMin: null, // Remotive gives salary in raw text, we'll leave it null for now
      salaryMax: null,
      salaryCurrency: null,
      salaryPeriod: 'unknown',
      status: 'open',
      publishedAt: raw.publication_date ? new Date(raw.publication_date).toISOString() : null,
      deadline: null,
      applyUrl: raw.url,
      raw: item,
    };
  }

  private async throttle() {
    if (this.throttleMs <= 0) return;
    const elapsed = this.now() - this.lastRequestAt;
    if (this.lastRequestAt > 0 && elapsed < this.throttleMs) await this.sleep(this.throttleMs - elapsed);
    this.lastRequestAt = this.now();
  }
}