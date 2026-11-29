import { JobicyAdapter } from './jobicy.adapter';

const SAMPLE = {
  id: 456,
  url: 'https://jobicy.com/job/456',
  jobTitle: 'Frontend Engineer',
  companyName: 'Startup Inc',
  jobGeo: 'USA',
  jobType: 'full-time',
  jobLevel: 'Senior',
  jobIndustry: 'Engineering',
  jobExcerpt: 'Looking for a frontend dev...',
  annualSalaryMin: '80000',
  annualSalaryMax: '120000',
  salaryCurrency: 'USD',
  pubDate: '2026-11-28T10:00:00Z',
};

describe('JobicyAdapter', () => {
  const adapter = new JobicyAdapter({ throttleMs: 0 });

  it('maps sample to NormalizedOpportunity', () => {
    const out = adapter.normalize(SAMPLE);
    expect(out).not.toBeNull();
    if (!out) return;
    expect(out.sourceKey).toBe('jobicy');
    expect(out.externalId).toBe('456');
    expect(out.title).toBe('Frontend Engineer');
    expect(out.salaryMin).toBe(80000);
    expect(out.salaryMax).toBe(120000);
    expect(out.salaryCurrency).toBe('USD');
  });

  it('returns null for invalid payload', () => {
    expect(adapter.normalize({})).toBeNull();
  });

  it('search() happy path', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(
      new Response(JSON.stringify({ jobs: [SAMPLE] }), { status: 200 })
    );
    const a = new JobicyAdapter({ fetchImpl, sleep: jest.fn() });
    const res = await a.search({ keywords: 'react' });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.page.items).toHaveLength(1);
  });
});