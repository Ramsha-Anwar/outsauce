import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { SupabaseService } from '../../supabase/supabase.service';
import type { AiService } from '../ai/ai.service';
import { EmployerService } from './employer.service';

const candidateId = '33333333-3333-4333-8333-333333333333';
const employerId = '11111111-1111-4111-8111-111111111111';

function makeProfile(overrides: Record<string, unknown> = {}) {
  return {
    id: candidateId,
    user_type: 'job_seeker',
    is_discoverable: true,
    full_name: 'A Candidate',
    skills: ['React'],
    extracted_skills: ['React'],
    extracted_experience: [
      { role: 'Frontend Developer', company: 'Example', duration: '2 years' },
    ],
    extracted_education: [],
    location: 'Lahore',
    ...overrides,
  };
}

function createService(
  options: {
    rows?: unknown[];
    count?: number;
    role?: string;
    singleRows?: unknown[];
    generate?: jest.Mock;
  } = {},
) {
  const rows = options.rows ?? [makeProfile()];
  const singles = [
    { user_type: options.role ?? 'employer' },
    ...(options.singleRows ?? []),
  ];
  const builder = {
    select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    overlaps: jest.fn().mockReturnThis(),
    ilike: jest.fn().mockReturnThis(),
    or: jest.fn().mockReturnThis(),
    order: jest.fn().mockReturnThis(),
    range: jest.fn().mockResolvedValue({
      data: rows,
      error: null,
      count: options.count ?? rows.length,
    }),
    maybeSingle: jest
      .fn()
      .mockImplementation(() =>
        Promise.resolve({ data: singles.shift() ?? null, error: null }),
      ),
  };
  const supabase = { from: jest.fn(() => builder) };
  const generate =
    options.generate ??
    jest.fn().mockResolvedValue(
      JSON.stringify({
        rankings: [
          {
            id: candidateId,
            score: 91,
            reason: 'React is listed in the candidate skills.',
          },
        ],
      }),
    );
  const service = new EmployerService(
    { getAdminClient: () => supabase } as unknown as SupabaseService,
    { generate } as unknown as AiService,
  );
  return { service, builder, supabase, generate };
}

describe('EmployerService', () => {
  it('returns candidate summaries sorted by AI score', async () => {
    const { service, generate } = createService();
    const result = await service.searchCandidates(employerId, {
      q: 'React Developer',
      skills: ['React'],
      page: 1,
      pageSize: 10,
    });

    expect(generate).toHaveBeenCalledWith(
      expect.objectContaining({
        temperature: 0.1,
        maxTokens: 1000,
        responseFormat: 'json',
      }),
    );
    expect(result.candidates[0]).toMatchObject({
      id: candidateId,
      match_score: 91,
      is_discoverable: true,
    });
    expect(result.candidates[0]).not.toHaveProperty('email');
    expect(result.totalCount).toBe(1);
  });

  it('excludes non-discoverable and non-job-seeker rows even if returned by the database', async () => {
    const { service, generate } = createService({
      rows: [
        makeProfile({ is_discoverable: false }),
        makeProfile({
          id: '44444444-4444-4444-8444-444444444444',
          user_type: 'employer',
        }),
      ],
    });
    const result = await service.searchCandidates(employerId, {
      page: 1,
      pageSize: 10,
    });

    expect(result.candidates).toHaveLength(0);
    expect(generate).not.toHaveBeenCalled();
  });

  it('falls back to deterministic scoring when AI inference fails', async () => {
    const { service } = createService({
      generate: jest.fn().mockRejectedValue(new Error('provider unavailable')),
    });
    const result = await service.searchCandidates(employerId, {
      q: 'React Developer',
      skills: ['React'],
      location: 'Lahore',
      page: 1,
      pageSize: 10,
    });

    expect(result.candidates[0].match_score).toBe(100);
    expect(result.candidates[0].match_reasons[0]).toContain('requested skills');
  });

  it('falls back when the AI response contains malformed JSON', async () => {
    const { service } = createService({
      generate: jest.fn().mockResolvedValue('{not json'),
    });
    const result = await service.searchCandidates(employerId, {
      skills: ['React'],
      page: 1,
      pageSize: 10,
    });

    expect(result.candidates[0].match_score).toBe(85);
    expect(result.candidates[0].match_reasons[0]).toContain('requested skills');
  });

  it('applies one-based pagination and reports the total filtered count', async () => {
    const { service, builder } = createService({ count: 27 });
    const result = await service.searchCandidates(employerId, {
      page: 2,
      pageSize: 10,
    });

    expect(builder.range).toHaveBeenCalledWith(10, 19);
    expect(result).toMatchObject({ page: 2, pageSize: 10, totalCount: 27 });
  });

  it('rejects profile details when the profile is not discoverable', async () => {
    const { service } = createService({
      singleRows: [makeProfile({ is_discoverable: false })],
    });
    await expect(
      service.getCandidate(employerId, candidateId),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('requires employer role for search and details', async () => {
    const { service } = createService({ role: 'job_seeker' });
    await expect(
      service.searchCandidates(employerId, { page: 1, pageSize: 10 }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.getCandidate(employerId, candidateId),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
