export type RankingMethod = 'rule_based' | 'ai' | 'fallback';

export interface RankingReason {
  field: string;
  detail: string;
  weight: number;
}

export interface RankedOpportunity {
  opportunityId: string;
  score: number;
  reasons: RankingReason[];
  method: RankingMethod;
  modelVersion: string | null;
  scoredAt: string;
}

export interface UserRankingProfile {
  skills: string[];
  targetRoles: string[];
  location: string | null;
  bio: string | null;
}
