import { NormalizedOpportunity, UserRankingProfile } from '@outsauce/shared';
import { RuleBasedRankerService } from './rule-based-ranker.service';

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

describe('RuleBasedRankerService', () => {
  const service = new RuleBasedRankerService();
  const fixedNow = new Date('2026-12-01T00:00:00.000Z');

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(fixedNow);
  });

  afterEach(() => jest.useRealTimers());

  it('scores a perfect match at 80 (2 skills matched)', () => {
    expect(service.score(PROFILE, makeJob()).score).toBe(80);
  });

  it('scores an empty profile at 0', () => {
    const profile: UserRankingProfile = { skills: [], targetRoles: [], location: null, bio: null };
    const job = makeJob({
      title: 'Unrelated Role',
      descriptionExcerpt: 'No matching terms',
      workMode: 'onsite',
      location: 'London',
      salaryMin: null,
      salaryMax: null,
      publishedAt: '2026-10-01T00:00:00.000Z',
    });
    expect(service.score(profile, job).score).toBe(0);
  });

  it('scores only matching skills at 20', () => {
    const job = makeJob({
      title: 'Developer',
      descriptionExcerpt: 'React and TypeScript',
      workMode: 'unknown',
      location: null,
      salaryMin: null,
      salaryMax: null,
      publishedAt: '2026-11-01T00:00:00.000Z',
    });
    expect(service.score({ ...PROFILE, targetRoles: [], location: null }, job).score).toBe(20);
  });

  it('awards remote location points for matching remote regions', () => {
    const job = makeJob({
      remoteRegions: ['Pakistan'],
      salaryMin: null,
      salaryMax: null,
      publishedAt: null,
    });
    expect(service.score({ ...PROFILE, skills: [], targetRoles: [] }, job).score).toBe(20);
  });

  it('awards remote location points when remoteRegions is empty', () => {
    const job = makeJob({
      remoteRegions: [],
      salaryMin: null,
      salaryMax: null,
      publishedAt: null,
    });
    expect(service.score({ ...PROFILE, skills: [], targetRoles: [] }, job).score).toBe(20);
  });

  it('awards onsite location points when the location string matches', () => {
    const job = makeJob({
      workMode: 'onsite',
      location: 'Islamabad, Pakistan',
      salaryMin: null,
      salaryMax: null,
      publishedAt: null,
    });
    expect(service.score({ ...PROFILE, skills: [], targetRoles: [] }, job).score).toBe(20);
  });

  it('does not award location points for an onsite location mismatch', () => {
    const job = makeJob({
      workMode: 'onsite',
      location: 'London',
      salaryMin: null,
      salaryMax: null,
      publishedAt: null,
    });
    expect(service.score({ ...PROFILE, skills: [], targetRoles: [] }, job).score).toBe(0);
  });

  it('awards freshness points within seven days', () => {
    const job = makeJob({ publishedAt: '2026-11-29T00:00:00.000Z' });
    expect(service.score({ ...PROFILE, skills: [], targetRoles: [], location: null }, job).score).toBe(20);
  });

  it('does not award freshness points for a job published 30 days ago', () => {
    const job = makeJob({ publishedAt: '2026-11-01T00:00:00.000Z' });
    expect(service.score({ ...PROFILE, skills: [], targetRoles: [], location: null }, job).score).toBe(10);
  });

  it('does not award salary points when both salary values are null', () => {
    const job = makeJob({ salaryMin: null, salaryMax: null });
    expect(service.score({ ...PROFILE, skills: [], targetRoles: [], location: null }, job).score).toBe(10);
  });

  it('awards salary points when only salaryMin is set', () => {
    const job = makeJob({ salaryMin: 1000, salaryMax: null });
    expect(service.score({ ...PROFILE, skills: [], targetRoles: [], location: null }, job).score).toBe(20);
  });

  it('caps skill points at 40 and total score at 100', () => {
    const skills = Array.from({ length: 25 }, (_, i) => `skill${i}`);
    const job = makeJob({ title: skills.join(' '), descriptionExcerpt: '', publishedAt: '2026-11-01T00:00:00.000Z' });
    const result = service.score({ ...PROFILE, skills }, job);
    expect(result.score).toBeLessThanOrEqual(100);
    expect(result.reasons.find((reason) => reason.field === 'skills')?.weight).toBe(40);
  });

  it('includes reasons for positive scores and none for a zero score', () => {
    expect(service.score(PROFILE, makeJob()).reasons.length).toBeGreaterThan(0);
    const emptyProfile: UserRankingProfile = { skills: [], targetRoles: [], location: null, bio: null };
    const zeroJob = makeJob({ workMode: 'unknown', publishedAt: '2026-11-01T00:00:00.000Z', salaryMin: null, salaryMax: null });
    expect(service.score(emptyProfile, zeroJob).reasons).toHaveLength(0);
  });

  it('returns the rule-based method, version, valid timestamp, and external ID', () => {
    const result = service.score(PROFILE, makeJob({ externalId: 'source-job-42' }));
    expect(result.method).toBe('rule_based');
    expect(result.modelVersion).toBe('baseline-v1');
    expect(result.opportunityId).toBe('source-job-42');
    expect(Number.isNaN(Date.parse(result.scoredAt))).toBe(false);
    expect(new Date(result.scoredAt).toISOString()).toBe(result.scoredAt);
  });
});
