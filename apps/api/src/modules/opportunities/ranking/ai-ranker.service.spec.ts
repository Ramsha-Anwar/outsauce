import { NormalizedOpportunity, UserRankingProfile } from '@outsauce/shared';
import { AiRankerService } from './ai-ranker.service';

function makeJob(overrides: Partial<NormalizedOpportunity> = {}): NormalizedOpportunity {
  return {
    sourceKey: 'himalayas',
    externalId: 'job-1',
    sourceUrl: 'https://example.com/job-1',
    title: 'React Developer',
    companyName: 'Acme',
    location: 'Remote',
    descriptionExcerpt: 'Looking for React and TypeScript experience.',
    workMode: 'remote',
    employmentType: 'full_time',
    seniority: 'Senior',
    categories: ['Engineering'],
    remoteRegions: ['Pakistan'],
    salaryMin: 1000,
    salaryMax: 2000,
    salaryCurrency: 'USD',
    salaryPeriod: 'monthly',
    status: 'open',
    publishedAt: '2026-11-30T00:00:00.000Z',
    deadline: null,
    applyUrl: null,
    raw: {},
    ...overrides,
  };
}

const PROFILE: UserRankingProfile = {
  skills: ['React', 'TypeScript'],
  targetRoles: ['Developer'],
  location: 'Pakistan',
  bio: null,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function providerResponse(url: string, content: string): Response {
  if (url.includes('generativelanguage.googleapis.com')) {
    return jsonResponse({ candidates: [{ content: { parts: [{ text: content }] } }] });
  }
  return jsonResponse({ choices: [{ message: { content } }] });
}

function fetchContent(content: string): jest.Mock {
  return jest.spyOn(global, 'fetch').mockImplementation(async (input) => 
    providerResponse(String(input), content)
  ) as unknown as jest.Mock; // <-- Yahan 'as unknown as jest.Mock' add karein
}

describe('AiRankerService', () => {
  const envKeys = ['GEMINI_API_KEY', 'OPENROUTER_API_KEY'] as const;
  const originalEnv: Partial<Record<(typeof envKeys)[number], string>> = {};
  let fetchMock: jest.SpyInstance;
  let setTimeoutSpy: jest.SpyInstance;
  let service: AiRankerService;

  beforeEach(() => {
    jest.resetAllMocks();
    for (const key of envKeys) {
      originalEnv[key] = process.env[key];
      process.env[key] = `test-${key.toLowerCase()}`;
    }
    // Resolve the service's documented 1-second inter-batch wait immediately.
    setTimeoutSpy = jest.spyOn(global, 'setTimeout').mockImplementation(((callback: (...args: unknown[]) => void) => {
      callback();
      return 0 as unknown as NodeJS.Timeout;
    }) as typeof setTimeout);
    service = new AiRankerService();
    fetchMock = jest.spyOn(global, 'fetch');
  });

  afterEach(() => {
    jest.restoreAllMocks();
    for (const key of envKeys) {
      const value = originalEnv[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it('uses NVIDIA through OpenRouter and returns its provider model version', async () => {
    fetchContent(JSON.stringify([{ id: 'job-1', score: 85, reasons: [{ field: 'skills', detail: 'React', weight: 40 }] }]));
    const result = await service.scoreBatch(PROFILE, [makeJob()]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      opportunityId: 'job-1', score: 85, method: 'ai',
      modelVersion: 'openrouter/nvidia/nemotron-3-ultra-550b-a55b:free',
      reasons: [{ field: 'skills', detail: 'React', weight: 40 }],
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('strips JSON code fences before parsing', async () => {
    fetchContent('```json\n[{"id":"job-1","score":70,"reasons":[]}]\n```');
    const result = await service.scoreBatch(PROFILE, [makeJob()]);
    expect(result).toHaveLength(1);
    expect(result[0].opportunityId).toBe('job-1');
  });

  it.each([[150, 100], [-20, 0]])('clamps provider score %i to %i', async (score, expected) => {
    fetchContent(JSON.stringify([{ id: 'job-1', score, reasons: [] }]));
    const result = await service.scoreBatch(PROFILE, [makeJob()]);
    expect(result).toHaveLength(1);
    expect(result[0].score).toBe(expected);
  });

  it('drops result ids that do not match a job in the batch', async () => {
    fetchContent(JSON.stringify([{ id: 'not-job-1', score: 50, reasons: [] }]));
    const result = await service.scoreBatch(PROFILE, [makeJob()]);
    expect(result).toHaveLength(0);
  });

  it('falls back to Gemini after NVIDIA through OpenRouter throws', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network error'))
      .mockImplementationOnce(async (input) => providerResponse(String(input), '[{"id":"job-1","score":80,"reasons":[]}]'));
    const result = await service.scoreBatch(PROFILE, [makeJob()]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ method: 'ai', modelVersion: 'gemini/gemini-1.5-flash' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('falls back to Baidu through OpenRouter after NVIDIA and Gemini throw', async () => {
    fetchMock.mockRejectedValueOnce(new Error('NVIDIA unavailable'))
      .mockRejectedValueOnce(new Error('Gemini unavailable'))
      .mockImplementationOnce(async (input) => providerResponse(String(input), '[{"id":"job-1","score":75,"reasons":[]}]'));
    const result = await service.scoreBatch(PROFILE, [makeJob()]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ method: 'ai', modelVersion: 'openrouter/baidu/ernie-5.5-flash-preview:free' });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('returns an empty array when all providers throw', async () => {
    fetchMock.mockRejectedValue(new Error('network error'));
    const result = await service.scoreBatch(PROFILE, [makeJob()]);
    expect(result).toHaveLength(0);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('returns an empty array for invalid JSON', async () => {
    fetchContent('not json');
    const result = await service.scoreBatch(PROFILE, [makeJob()]);
    expect(result).toHaveLength(0);
  });

  it('returns an empty array when valid JSON has the wrong shape', async () => {
    fetchContent(JSON.stringify({ foo: 'bar' }));
    const result = await service.scoreBatch(PROFILE, [makeJob()]);
    expect(result).toHaveLength(0);
  });

  it('returns empty when every provider key is unset', async () => {
    for (const key of envKeys) delete process.env[key];
    service = new AiRankerService();
    const result = await service.scoreBatch(PROFILE, [makeJob()]);
    expect(result).toHaveLength(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns empty for no jobs without calling fetch', async () => {
    const result = await service.scoreBatch(PROFILE, []);
    expect(result).toHaveLength(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('processes seven jobs in two batches and waits 1000ms between batches', async () => {
    fetchContent(JSON.stringify([{ id: 'job-1', score: 50, reasons: [] }]));
    const jobs = Array.from({ length: 7 }, (_, index) => makeJob({ externalId: `job-${index + 1}` }));
    await service.scoreBatch(PROFILE, jobs);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
    expect(setTimeoutSpy.mock.calls[0][1]).toBe(1000);
  });

  it('logs a warning when fewer matched results are returned than jobs in the batch', async () => {
    const warn = jest.spyOn((service as any).logger, 'warn').mockImplementation();
    fetchContent(JSON.stringify([
      { id: 'job-1', score: 50, reasons: [] },
      { id: 'job-2', score: 50, reasons: [] },
      { id: 'job-3', score: 50, reasons: [] },
    ]));
    const jobs = Array.from({ length: 5 }, (_, index) => makeJob({ externalId: `job-${index + 1}` }));
    const result = await service.scoreBatch(PROFILE, jobs);
    expect(result).toHaveLength(3);
    expect(warn).toHaveBeenCalled();
  });

  it('falls through to Gemini after an HTTP 429 from NVIDIA through OpenRouter', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ message: 'rate limited' }, 429))
      .mockImplementationOnce(async (input) => providerResponse(String(input), '[{"id":"job-1","score":60,"reasons":[]}]'));
    const result = await service.scoreBatch(PROFILE, [makeJob()]);
    expect(result).toHaveLength(1);
    expect(result[0].modelVersion).toBe('gemini/gemini-1.5-flash');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('treats an empty NVIDIA choices array as a failure and tries Gemini', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ choices: [] }))
      .mockImplementationOnce(async (input) => providerResponse(String(input), '[{"id":"job-1","score":60,"reasons":[]}]'));
    const result = await service.scoreBatch(PROFILE, [makeJob()]);
    expect(result).toHaveLength(1);
    expect(result[0].modelVersion).toBe('gemini/gemini-1.5-flash');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
