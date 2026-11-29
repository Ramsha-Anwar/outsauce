import type {
  NormalizedOpportunity,
  OpportunitySourceAdapter,
  SearchCriteria,
  SourcePage,
  SourceResult,
} from '@outsauce/shared';

const REMOTEOK_URL = 'https://remoteok.com/api';
const DEFAULT_THROTTLE_MS = 2000;
const DEFAULT_TIMEOUT_MS = 10000;

export interface RemoteOKAdapterOptions {
  throttleMs?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

export class RemoteOKAdapter implements OpportunitySourceAdapter {
  readonly sourceKey = 'remoteok';
  readonly displayName = 'RemoteOK';

  private readonly throttleMs: number;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly now: () => number;
  private lastRequestAt = 0;

  constructor(options: RemoteOKAdapterOptions = {}) {
    this.throttleMs = options.throttleMs ?? DEFAULT_THROTTLE_MS;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.sleep = options.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.now = options.now ?? (() => Date.now());
  }

  async search(criteria: SearchCriteria): Promise<SourceResult> {
    await this.throttle();

    let response: Response;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        response = await this.fetchImpl(REMOTEOK_URL, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
            Accept: 'application/json',
          },
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      return { ok: false, error: { sourceKey: this.sourceKey, code: isAbort ? 'timeout' : 'network', message: 'Failed to fetch RemoteOK' } };
    }

    if (!response.ok) {
      return { ok: false, error: { sourceKey: this.sourceKey, code: response.status === 429 ? 'rate_limit' : 'http', message: `HTTP ${response.status}`, httpStatus: response.status } };
    }

    const json: any = await response.json().catch(() => null);
    if (!Array.isArray(json)) {
      return { ok: false, error: { sourceKey: this.sourceKey, code: 'parse', message: 'Invalid JSON structure' } };
    }

    let jobs = json.slice(1); // Skip legal disclaimer
    if (criteria.keywords) {
      const kw = criteria.keywords.toLowerCase();
      jobs = jobs.filter((j: any) => 
        (j.position && j.position.toLowerCase().includes(kw)) || 
        (j.tags && j.tags.some((t: string) => t.toLowerCase().includes(kw))) ||
        (j.company && j.company.toLowerCase().includes(kw))
      );
    }

    const items = jobs.map((j: any) => this.normalize(j)).filter(Boolean) as NormalizedOpportunity[];

    return {
      ok: true,
      page: { items, nextPage: null, totalCount: items.length, fetchedAt: new Date().toISOString(), rawResponse: json },
    };
  }

  normalize(item: unknown): NormalizedOpportunity | null {
    if (!item || typeof item !== 'object') return null;
    const raw = item as any;
    if (!raw.id || !raw.position || !raw.url) return null;

    return {
      sourceKey: this.sourceKey,
      externalId: String(raw.id),
      sourceUrl: raw.url,
      title: raw.position,
      companyName: raw.company || null,
      location: raw.location || 'Remote',
      descriptionExcerpt: raw.description ? raw.description.replace(/<[^>]+>/g, '').substring(0, 200) + '...' : null,
      workMode: 'remote',
      employmentType: 'unknown',
      seniority: null,
      categories: Array.isArray(raw.tags) ? raw.tags : [],
      remoteRegions: ['Worldwide'],
      salaryMin: raw.salary_min ? Number(raw.salary_min) : null,
      salaryMax: raw.salary_max ? Number(raw.salary_max) : null,
      salaryCurrency: 'USD',
      salaryPeriod: 'annual',
      status: 'open',
      publishedAt: raw.date ? new Date(raw.date).toISOString() : null,
      deadline: null,
      applyUrl: raw.apply_url || raw.url,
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