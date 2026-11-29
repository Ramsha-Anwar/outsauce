import type {
  NormalizedOpportunity,
  OpportunitySourceAdapter,
  SearchCriteria,
  SourceResult,
} from '@outsauce/shared';

const JOBICY_URL = 'https://jobicy.com/api/v2/remote-jobs';
const DEFAULT_THROTTLE_MS = 2000;
const DEFAULT_TIMEOUT_MS = 10000;

export interface JobicyAdapterOptions {
  throttleMs?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

export class JobicyAdapter implements OpportunitySourceAdapter {
  readonly sourceKey = 'jobicy';
  readonly displayName = 'Jobicy';

  private readonly throttleMs: number;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly now: () => number;
  private lastRequestAt = 0;

  constructor(options: JobicyAdapterOptions = {}) {
    this.throttleMs = options.throttleMs ?? DEFAULT_THROTTLE_MS;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.sleep = options.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.now = options.now ?? (() => Date.now());
  }

  async search(criteria: SearchCriteria): Promise<SourceResult> {
    await this.throttle();

    const params = new URLSearchParams();
    // Removed strict keyword filter to avoid 0 results. We'll fetch latest jobs.
    params.set('count', String(Math.min(criteria.limit ?? 50, 50)));

    const url = `${JOBICY_URL}?${params.toString()}`;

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
      return { ok: false, error: { sourceKey: this.sourceKey, code: isAbort ? 'timeout' : 'network', message: 'Failed to fetch Jobicy' } };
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
      page: { items, nextPage: null, totalCount: items.length, fetchedAt: new Date().toISOString(), rawResponse: json },
    };
  }

  normalize(item: unknown): NormalizedOpportunity | null {
    if (!item || typeof item !== 'object') return null;
    const raw = item as any;
    if (!raw.id || !raw.jobTitle || !raw.url) return null;

    const parseNum = (val: any) => {
      const n = Number(val);
      return isNaN(n) ? null : n;
    };
    const parseDate = (val: any) => {
      if (!val) return null;
      const d = new Date(val);
      return isNaN(d.getTime()) ? null : d.toISOString();
    };
    // Helper to handle both String and Array types from Jobicy
    const parseArrayOrString = (val: any): string[] => {
      if (!val) return [];
      if (Array.isArray(val)) return val.map(String);
      return [String(val)];
    };

    const jobTypes = parseArrayOrString(raw.jobType);
    const empType = jobTypes.length > 0 ? jobTypes[0].toLowerCase().replace(' ', '_') : 'unknown';
    const industries = parseArrayOrString(raw.jobIndustry);
    const geos = parseArrayOrString(raw.jobGeo);

    return {
      sourceKey: this.sourceKey,
      externalId: String(raw.id),
      sourceUrl: raw.url,
      title: raw.jobTitle,
      companyName: raw.companyName || null,
      location: geos.length > 0 ? geos.join(', ') : 'Remote',
      descriptionExcerpt: raw.jobExcerpt || null,
      workMode: 'remote',
      employmentType: empType as any,
      seniority: raw.jobLevel || null,
      categories: industries,
      remoteRegions: geos.length > 0 ? geos : ['Worldwide'],
      salaryMin: parseNum(raw.annualSalaryMin),
      salaryMax: parseNum(raw.annualSalaryMax),
      salaryCurrency: raw.salaryCurrency || null,
      salaryPeriod: 'annual',
      status: 'open',
      publishedAt: parseDate(raw.pubDate),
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