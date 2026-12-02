import type { NormalizedOpportunity, UserRankingProfile } from '@outsauce/shared';
import type { LabeledPair } from './types';

/**
 * Convert a labeled pair's opportunity fields into the canonical
 * NormalizedOpportunity shape used by both rankers.
 * Fields not present in the labeled dataset are set to null / 'unknown'
 * — never guessed — so the ranker sees the same information the
 * human annotator saw.
 */
export function pairToNormalizedOpportunity(
  pair: LabeledPair,
): NormalizedOpportunity {
  return {
    sourceKey: 'eval',
    externalId: pair.opportunityId,
    sourceUrl: '',
    title: pair.opportunityTitle,
    companyName: null,
    location: pair.opportunityLocation,
    descriptionExcerpt: pair.opportunityDescriptionExcerpt,
    workMode: inferWorkMode(pair.opportunityLocation),
    employmentType: 'unknown',
    seniority: null,
    categories: [],
    remoteRegions: pair.opportunityRemoteRegions,
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: null,
    salaryPeriod: 'unknown',
    status: 'open',
    publishedAt: null,
    deadline: null,
    applyUrl: null,
    raw: { evalPair: true },
  };
}

export function pairToRankingProfile(
  pair: LabeledPair,
): UserRankingProfile {
  return {
    skills: pair.profileSummary.skills,
    targetRoles: pair.profileSummary.targetRoles,
    location: pair.profileSummary.location,
    bio: pair.profileSummary.bio,
  };
}

function inferWorkMode(location: string): NormalizedOpportunity['workMode'] {
  const lower = location.toLowerCase();
  if (lower.includes('remote')) return 'remote';
  if (lower.includes('hybrid')) return 'hybrid';
  if (lower.includes('onsite') || lower.includes('on-site')) return 'onsite';
  return 'unknown';
}