import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { AiRankerService } from '../../apps/api/src/modules/opportunities/ranking/ai-ranker.service';
import { loadDataset, filterBySplit, groupByUser } from './lib/dataset-loader';
import {
  pairToNormalizedOpportunity,
  pairToRankingProfile,
} from './lib/normalizer';
import type { PredictionsFile, ScorePrediction } from './lib/types';
import { loadEnv } from './lib/env';

const SPLIT = (process.env.EVAL_SPLIT ?? 'test') as 'train' | 'dev' | 'test' | 'all';
const DATASET_PATH = process.env.EVAL_DATASET ?? 'datasets/labeled_pairs.json';
const OUT_PATH = process.env.EVAL_OUT_AI ?? 'results/ai_predictions.json';

async function main() {
  loadEnv();

  const keys = ['GROQ_API_KEY', 'GEMINI_API_KEY', 'OPENROUTER_API_KEY'];
  const setKeys = keys.filter((k) => !!process.env[k]);
  if (setKeys.length === 0) {
    console.error(`No AI provider keys set. At least one of ${keys.join(', ')} must be present.`);
    process.exit(1);
  }
  console.log(`AI provider keys present: ${setKeys.join(', ')}`);

  const allPairs = loadDataset(DATASET_PATH);
  const split = filterBySplit(allPairs, SPLIT);
  console.log(`Loaded ${allPairs.length} pairs, using ${split.length} in split=${SPLIT}`);

  // --- RESUME LOGIC START ---
  const absOut = resolve(process.cwd(), OUT_PATH);
  let existingPredictions: ScorePrediction[] = [];
  
  if (existsSync(absOut)) {
    try {
      const existingData = JSON.parse(readFileSync(absOut, 'utf8')) as PredictionsFile;
      existingPredictions = existingData.predictions;
      console.log(`Found existing predictions file with ${existingPredictions.length} scored jobs. Resuming...`);
    } catch (e) {
      console.log("Could not parse existing predictions. Starting from scratch.");
    }
  }

  const alreadyScoredIds = new Set(existingPredictions.map(p => p.opportunityId));
  // --- RESUME LOGIC END ---

  const byUser = groupByUser(split);
  const ranker = new AiRankerService();
  const newPredictions: ScorePrediction[] = [];

  let totalAi = 0;
  let totalFallback = 0;
  let totalSkipped = 0;

  for (const [userId, pairs] of byUser) {
    const profile = pairToRankingProfile(pairs[0]);
    
    // Filter out jobs that are already scored
    const pairsToProcess = pairs.filter(p => !alreadyScoredIds.has(p.opportunityId));
    
    if (pairsToProcess.length === 0) {
      totalSkipped += pairs.length;
      continue;
    }

    const normalized = pairsToProcess.map(pairToNormalizedOpportunity);

    const aiResults = await ranker.scoreBatch(profile, normalized);

    const { RuleBasedRankerService } = await import(
      '../../apps/api/src/modules/opportunities/ranking/rule-based-ranker.service'
    );
    const fallback = new RuleBasedRankerService();
    const aiMap = new Map(aiResults.map((r) => [r.opportunityId, r] as const));

    pairsToProcess.forEach((pair, idx) => {
      const ai = aiMap.get(pair.opportunityId);
      if (ai) {
        totalAi++;
        newPredictions.push({
          userId,
          opportunityId: pair.opportunityId,
          score: ai.score,
          rank: 0, // Rank will be calculated later
          method: 'ai',
          modelVersion: ai.modelVersion,
          scoredAt: ai.scoredAt,
        });
      } else {
        totalFallback++;
        const res = fallback.score(profile, normalized[idx]);
        newPredictions.push({
          userId,
          opportunityId: pair.opportunityId,
          score: res.score,
          rank: 0,
          method: 'fallback',
          modelVersion: res.modelVersion,
          scoredAt: res.scoredAt,
        });
      }
    });
  }

  // Combine existing and new predictions
  const allPredictions = [...existingPredictions, ...newPredictions];

  // Recalculate Ranks for all users
  const predictionsByUser = new Map<string, ScorePrediction[]>();
  for (const p of allPredictions) {
    const arr = predictionsByUser.get(p.userId) ?? [];
    arr.push(p);
    predictionsByUser.set(p.userId, arr);
  }

  for (const [userId, preds] of predictionsByUser) {
    preds.sort((a, b) => b.score - a.score);
    preds.forEach((p, i) => p.rank = i + 1);
  }

  const out: PredictionsFile = {
    generatedAt: new Date().toISOString(),
    splitFilter: SPLIT,
    system: 'ai',
    predictions: allPredictions,
  };

  mkdirSync(resolve(absOut, '..'), { recursive: true });
  writeFileSync(absOut, JSON.stringify(out, null, 2), 'utf8');

  console.log(
    `\n✅ Evaluation complete!` +
    `\n- Already Scored (Skipped): ${totalSkipped}` +
    `\n- Newly Scored via AI: ${totalAi}` +
    `\n- Newly Scored via Fallback: ${totalFallback}` +
    `\n- Total Predictions Saved: ${allPredictions.length}` +
    `\n-> Saved to ${OUT_PATH}`
  );
  
  if (totalFallback > 0) {
    console.warn(`\n⚠ ${totalFallback} pairs fell back to rule-based. Run the script again to retry them!`);
  }
}

main().catch(console.error);