import { ArbeitnowAdapter } from './arbeitnow.adapter';

const SAMPLE = {
  slug: 'react-dev-berlin', url: 'https://arbeitnow.com/jobs/react-dev', title: 'React Developer',
  company_name: 'Berlin Tech', location: 'Berlin', remote: true, tags: ['react'],
  description: '<p>Join our team</p>', created_at: 1794317072,
};

describe('ArbeitnowAdapter', () => {
  const adapter = new ArbeitnowAdapter({ throttleMs: 0 });

  it('maps sample to NormalizedOpportunity', () => {
    const out = adapter.normalize(SAMPLE);
    expect(out).not.toBeNull();
    if (!out) return;
    expect(out.sourceKey).toBe('arbeitnow');
    expect(out.workMode).toBe('remote');
  });

  it('returns null for invalid payload', () => { expect(adapter.normalize({})).toBeNull(); });

  it('search() happy path', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: [SAMPLE], links: { next: '...' } }), { status: 200 })
    );
    const a = new ArbeitnowAdapter({ fetchImpl, sleep: jest.fn() });
    const res = await a.search({ page: 1 });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.page.nextPage).toBe(2);
  });
});