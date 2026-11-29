import type {
  NormalizedOpportunity,
  OpportunitySourceAdapter,
  SearchCriteria,
  SourceResult,
} from '@outsauce/shared';

const ARBEITNOW_URL = 'https://www.arbeitnow.com/api/job-board-api';
const DEFAULT_THROTTLE_MS = 2000;
const DEFAULT_TIMEOUT_MS = 10000;

export interface ArbeitnowAdapterOptions {
  throttleMs?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

export class ArbeitnowAdapter implements OpportunitySourceAdapter {
  readonly sourceKey = 'arbeitnow';
  readonly displayName = 'Arbeitnow';

  private readonly throttleMs: number;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly now: () => number;
  private lastRequestAt = 0;

  constructor(options: ArbeitnowAdapterOptions = {}) {
    this.throttleMs = options.throttleMs ?? DEFAULT_THROTTLE_MS;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.sleep = options.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.now = options.now ?? (() => Date.now());
  }

  async search(criteria: SearchCriteria): Promise<SourceResult> {
    await this.throttle();

    const params = new URLSearchParams();
    params.set('page', String(criteria.page ?? 1));
    const url = `${ARBEITNOW_URL}?${params.toString()}`;

    let response: Response;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        response = await this.fetchImpl(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
      } finally {
        clearTimeout(timeout);
      }
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      return { ok: false, error: { sourceKey: this.sourceKey, code: isAbort ? 'timeout' : 'network', message: 'Failed to fetch Arbeitnow' } };
    }

    if (!response.ok) {
      return { ok: false, error: { sourceKey: this.sourceKey, code: response.status === 429 ? 'rate_limit' : 'http', message: `HTTP ${response.status}`, httpStatus: response.status } };
    }

    const json: any = await response.json().catch(() => null);
    if (!json || !Array.isArray(json.data)) {
      return { ok: false, error: { sourceKey: this.sourceKey, code: 'parse', message: 'Invalid JSON structure' } };
    }

    const nextPage = json.links?.next ? (criteria.page ?? 1) + 1 : null;
    const items = json.data.map((j: any) => this.normalize(j)).filter(Boolean) as NormalizedOpportunity[];

    return {
      ok: true,
      page: { items, nextPage, totalCount: items.length, fetchedAt: new Date().toISOString(), rawResponse: json },
    };
  }

  normalize(item: unknown): NormalizedOpportunity | null {
    if (!item || typeof item !== 'object') return null;
    const raw = item as any;
    if (!raw.slug || !raw.title || !raw.url) return null;

    return {
      sourceKey: this.sourceKey,
      externalId: raw.slug,
      sourceUrl: raw.url,
      title: raw.title,
      companyName: raw.company_name || null,
      location: raw.location || 'Remote',
      descriptionExcerpt: raw.description ? raw.description.replace(/<[^>]+>/g, '').substring(0, 200) + '...' : null,
      workMode: raw.remote ? 'remote' : 'onsite',
      employmentType: 'unknown',
      seniority: null,
      categories: Array.isArray(raw.tags) ? raw.tags : [],
      remoteRegions: raw.remote ? ['Worldwide'] : ['Europe'],
      salaryMin: null,
      salaryMax: null,
      salaryCurrency: null,
      salaryPeriod: 'unknown',
      status: 'open',
      publishedAt: raw.created_at ? new Date(raw.created_at * 1000).toISOString() : null,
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