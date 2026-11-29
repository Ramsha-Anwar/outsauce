import { RemoteOKAdapter } from './remoteok.adapter';

const SAMPLE = {
  id: '123', url: 'https://remoteok.com/remote-jobs/123', position: 'React Engineer',
  company: 'Remote Inc', location: 'Worldwide', tags: ['react', 'javascript'],
  salary_min: 80000, salary_max: 120000, date: '2026-11-28T10:00:00Z', description: '<p>Building cool stuff</p>',
};

describe('RemoteOKAdapter', () => {
  const adapter = new RemoteOKAdapter({ throttleMs: 0 });

  it('maps sample to NormalizedOpportunity', () => {
    const out = adapter.normalize(SAMPLE);
    expect(out).not.toBeNull();
    if (!out) return;
    expect(out.sourceKey).toBe('remoteok');
    expect(out.title).toBe('React Engineer');
    expect(out.salaryMin).toBe(80000);
  });

  it('returns null for invalid payload', () => { expect(adapter.normalize({})).toBeNull(); });

  it('search() happy path and skips legal disclaimer', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(
      new Response(JSON.stringify([{ legal: 'disclaimer' }, SAMPLE]), { status: 200 })
    );
    const a = new RemoteOKAdapter({ fetchImpl, sleep: jest.fn() });
    const res = await a.search({ keywords: 'react' });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.page.items).toHaveLength(1);
  });
});