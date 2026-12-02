import { OpportunitiesService } from './opportunities.service';

describe('Unified opportunity ranking', () => {
  it('ranks direct and external jobs by UUID, limits AI to 20, and omits contact email', async () => {
    const items = Array.from({ length: 21 }, (_, index) => ({
      id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
      source_key: index === 0 ? 'outsauce_direct' : 'remoteok',
      external_id: index === 0 ? 'direct-id' : 'same-external-id',
      source_url: 'https://example.test/job',
      title: 'React Engineer',
      company_name: 'Acme',
      location: null,
      description_excerpt: 'React Node',
      description: 'Private description',
      work_mode: 'remote',
      employment_type: 'full_time',
      seniority: null,
      categories: [],
      remote_regions: [],
      salary_min: null,
      salary_max: null,
      salary_currency: null,
      salary_period: 'unknown',
      status: 'open',
      published_at: null,
      deadline: null,
      apply_url: null,
      first_seen_at: '',
      last_seen_at: '',
      last_checked_at: '',
      raw: {},
      created_at: '',
      updated_at: '',
      job_type: index === 0 ? 'employer_posted' : 'external',
      employer_id: null,
      contact_email: 'private@example.test',
      is_active: true,
    }));
    const service = Object.create(OpportunitiesService.prototype) as any;
    service.repository = {
      markStaleEmployerPosts: jest.fn(),
      getUserProfile: jest
        .fn()
        .mockResolvedValue({
          skills: ['React'],
          targetRoles: [],
          location: null,
          bio: null,
        }),
      list: jest
        .fn()
        .mockResolvedValue({ items, totalCount: 21, page: 1, pageSize: 21 }),
      getSavedOpportunityIds: jest
        .fn()
        .mockResolvedValue(new Set([items[0].id])),
    };
    service.ruleBasedRanker = {
      score: jest.fn((_profile, job) => ({
        opportunityId: job.externalId,
        score: 40,
        reasons: [],
        method: 'rule_based',
      })),
    };
    service.aiRanker = {
      scoreBatch: jest.fn(async (_profile, jobs) => [
        {
          opportunityId: jobs[0].externalId,
          score: 80,
          reasons: [],
          method: 'ai',
        },
      ]),
    };
    service.logger = { warn: jest.fn() };
    const result = await service.getRankedOpportunities(
      'user-a',
      { page: 1, pageSize: 21 },
      true,
    );
    expect(service.aiRanker.scoreBatch).toHaveBeenCalledWith(
      expect.anything(),
      expect.arrayContaining([
        expect.objectContaining({ externalId: items[0].id }),
      ]),
    );
    expect(service.aiRanker.scoreBatch.mock.calls[0][1]).toHaveLength(20);
    expect(
      result.items.find((row: any) => row.id === items[0].id),
    ).toMatchObject({
      job_type: 'employer_posted',
      is_saved: true,
      matchScore: { score: 80 },
    });
    expect(result.items[0]).not.toHaveProperty('contact_email');
    expect(result.items[0]).not.toHaveProperty('raw');
  });

  it('strips contact email, full description, and raw payload from public lists', async () => {
    const service = Object.create(OpportunitiesService.prototype) as any;
    const row = {
      id: 'job-id',
      title: 'Role',
      contact_email: 'private@example.test',
      description: 'full text',
      raw: { private: true },
      job_type: 'employer_posted',
      is_active: true,
    };
    service.repository = {
      markStaleEmployerPosts: jest.fn(),
      list: jest
        .fn()
        .mockResolvedValue({
          items: [row],
          totalCount: 1,
          page: 1,
          pageSize: 20,
        }),
    };
    const result = await service.list({});
    expect(result.items[0]).toMatchObject({
      id: 'job-id',
      job_type: 'employer_posted',
    });
    expect(result.items[0]).not.toHaveProperty('contact_email');
    expect(result.items[0]).not.toHaveProperty('description');
    expect(result.items[0]).not.toHaveProperty('raw');
  });
});
