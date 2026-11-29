import { RemotiveAdapter } from './remotive.adapter';

const SAMPLE = {
  id: 123,
  url: 'https://remotive.com/job/123',
  title: 'React Developer',
  company_name: 'Tech Corp',
  category: 'Software Development',
  job_type: 'full_time',
  candidate_required_location: 'Worldwide',
  publication_date: '2026-11-28T12:00:00',
  description: '<p>We are looking for React devs...</p>',
};

describe('RemotiveAdapter', () => {
  const adapter = new RemotiveAdapter({ throttleMs: 0 });

  it('maps sample to NormalizedOpportunity', () => {
    const out = adapter.normalize(SAMPLE);
    expect(out).not.toBeNull();
    if (!out) return;
    expect(out.sourceKey).toBe('remotive');
    expect(out.externalId).toBe('123');
    expect(out.title).toBe('React Developer');
    expect(out.workMode).toBe('remote');
    expect(out.employmentType).toBe('full_time');
    expect(out.descriptionExcerpt).not.toContain('<p>'); // HTML stripped
  });

  it('returns null for invalid payload', () => {
    expect(adapter.normalize({})).toBeNull();
  });

  it('search() happy path', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(
      new Response(JSON.stringify({ 'job-count': 1, jobs: [SAMPLE] }), { status: 200 })
    );
    const a = new RemotiveAdapter({ fetchImpl, sleep: jest.fn() });
    const res = await a.search({ keywords: 'react' });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.page.items).toHaveLength(1);
  });
});