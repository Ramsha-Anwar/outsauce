export interface EvalProfileSummary {
  skills: string[];
  targetRoles: string[];
  location: string;
  bio: string | null;
}

export interface LabeledPair {
  userId: string;
  profileSummary: EvalProfileSummary;
  opportunityId: string;
  opportunityTitle: string;
  opportunityDescriptionExcerpt: string;
  opportunityLocation: string;
  opportunityRemoteRegions: string[];
  humanRelevanceLabel: 0 | 1 | 2 | 3;
  rationale: string;
  labeledBy: string;
  labeledAt: string;
  split: 'train' | 'dev' | 'test';
}

export interface ScorePrediction {
  userId: string;
  opportunityId: string;
  score: number;          // 0-100
  rank: number;           // 1-based, per user
  method: 'rule_based' | 'ai' | 'fallback';
  modelVersion: string;
  scoredAt: string;
}

export interface PredictionsFile {
  generatedAt: string;
  splitFilter: 'train' | 'dev' | 'test' | 'all';
  system: 'rule_based' | 'ai';
  predictions: ScorePrediction[];
}

export interface MetricResult {
  system: 'rule_based' | 'ai';
  split: 'train' | 'dev' | 'test' | 'all';
  totalPairs: number;
  totalUsers: number;
  precisionAt10: number;
  ndcgAt10: number;
  labelAgreement: number;    // % within ±1
  rankingAgreement: number;  // mean Spearman
  labelDistribution: Record<'0' | '1' | '2' | '3', number>;
  perUser: {
    userId: string;
    precisionAt10: number;
    ndcgAt10: number;
    labelAgreement: number;
    spearman: number;
  }[];
}

export interface MetricsReport {
  generatedAt: string;
  split: 'train' | 'dev' | 'test' | 'all';
  datasetSize: number;
  rule_based: MetricResult;
  ai: MetricResult;
  deltas: {
    precisionAt10: number;
    ndcgAt10: number;
    labelAgreement: number;
    rankingAgreement: number;
  };
  warnings: string[];
}