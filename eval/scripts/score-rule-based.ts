import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { RuleBasedRankerService } from '../../apps/api/src/modules/opportunities/ranking/rule-based-ranker.service';
import { loadDataset, filterBySplit, groupByUser } from './lib/dataset-loader';
import {
  pairToNormalizedOpportunity,
  pairToRankingProfile,
} from './lib/normalizer';
import type { PredictionsFile, ScorePrediction } from './lib/types';

const SPLIT = (process.env.EVAL_SPLIT ?? 'test') as
  | 'train'
  | 'dev'
  | 'test'
  | 'all';
const DATASET_PATH = process.env.EVAL_DATASET ?? 'datasets/labeled_pairs.json';
const OUT_PATH = process.env.EVAL_OUT_RULE ?? 'results/rule_based_predictions.json';

async function main() {
  const allPairs = loadDataset(DATASET_PATH);
  const split = filterBySplit(allPairs, SPLIT);
  console.log(`Loaded ${allPairs.length} pairs, using ${split.length} in split=${SPLIT}`);

  const byUser = groupByUser(split);
  const ranker = new RuleBasedRankerService();
  const predictions: ScorePrediction[] = [];

  for (const [userId, pairs] of byUser) {
    const profile = pairToRankingProfile(pairs[0]);
    const scored = pairs.map((pair) => {
      const normalized = pairToNormalizedOpportunity(pair);
      const result = ranker.score(profile, normalized);
      return { pair, result };
    });

    // Sort by score desc; rank starts at 1
    scored.sort((a, b) => b.result.score - a.result.score);

    scored.forEach(({ pair, result }, idx) => {
      predictions.push({
        userId,
        opportunityId: pair.opportunityId,
        score: result.score,
        rank: idx + 1,
        method: 'rule_based',
        modelVersion: result.modelVersion,
        scoredAt: result.scoredAt,
      });
    });
  }

  const out: PredictionsFile = {
    generatedAt: new Date().toISOString(),
    splitFilter: SPLIT,
    system: 'rule_based',
    predictions,
  };

  const absOut = resolve(process.cwd(), OUT_PATH);
  mkdirSync(resolve(absOut, '..'), { recursive: true });
  writeFileSync(absOut, JSON.stringify(out, null, 2), 'utf8');
  console.log(`Wrote ${predictions.length} predictions to ${OUT_PATH}`);
}

main().catch((e) => {
  console.error('score-rule-based failed:', e);
  process.exit(1);
});