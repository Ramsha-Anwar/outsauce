export type RankingMethod = 'rule_based' | 'ai' | 'fallback';

export interface RankingReason {
  field: string;
  detail: string;
  weight: number;
}

export interface RankedOpportunity {
  /**
   * Identifier used to match a score back to its job.
   * Equals `NormalizedOpportunity.externalId` (source-native id).
   * Not the database UUID — that lives on OpportunityRow.id.
   */
  opportunityId: string;
  score: number;
  reasons: RankingReason[];
  method: RankingMethod;
  /**
   * Provider/model string, e.g. 'openrouter/nvidia/nemotron-3-ultra-550b-a55b:free',
   * 'gemini/gemini-1.5-flash', 'baseline-v1'.
   * Needed for PR-10 evaluation traceability (fix-plan P4-06).
   */
  modelVersion: string;
  scoredAt: string;
}

export interface UserRankingProfile {
  skills: string[];
  targetRoles: string[];
  location: string | null;
  bio: string | null;
}
