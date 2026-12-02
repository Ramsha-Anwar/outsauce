import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadDataset, filterBySplit, groupByUser } from './lib/dataset-loader';
import {
  precisionAtK,
  ndcgAtK,
  labelAgreement,
  spearman,
} from './lib/metrics';
import type {
  LabeledPair,
  PredictionsFile,
  ScorePrediction,
  MetricResult,
  MetricsReport,
} from './lib/types';

const SPLIT = (process.env.EVAL_SPLIT ?? 'test') as 'train' | 'dev' | 'test' | 'all';
const DATASET_PATH = process.env.EVAL_DATASET ?? 'datasets/labeled_pairs.json';
const RULE_PATH = process.env.EVAL_OUT_RULE ?? 'results/rule_based_predictions.json';
const AI_PATH = process.env.EVAL_OUT_AI ?? 'results/ai_predictions.json';
const OUT_PATH = process.env.EVAL_METRICS ?? 'results/metrics.json';

function loadPredictions(path: string, system: 'rule_based' | 'ai'): ScorePrediction[] {
  const abs = resolve(process.cwd(), path);
  const raw = readFileSync(abs, 'utf8');
  const parsed = JSON.parse(raw) as PredictionsFile;
  if (parsed.system !== system) {
    throw new Error(`Predictions file at ${path} has system=${parsed.system}, expected ${system}`);
  }
  return parsed.predictions;
}

function computeForSystem(
  system: 'rule_based' | 'ai',
  pairs: LabeledPair[],
  predictions: ScorePrediction[],
): MetricResult {
  const byUser = groupByUser(pairs);
  const predsByUser = new Map<string, ScorePrediction[]>();
  for (const p of predictions) {
    const arr = predsByUser.get(p.userId) ?? [];
    arr.push(p);
    predsByUser.set(p.userId, arr);
  }

  const gtMap = new Map(pairs.map((p) => [p.opportunityId, p] as const));

  let totalPrec = 0;
  let totalNdcg = 0;
  let userCount = 0;
  const perUser: MetricResult['perUser'] = [];

  for (const [userId, userPairs] of byUser) {
    const userPreds = predsByUser.get(userId) ?? [];
    if (userPreds.length === 0) continue;

    const ranked = userPreds
      .sort((a, b) => a.rank - b.rank)
      .map((p) => gtMap.get(p.opportunityId))
      .filter((p): p is LabeledPair => !!p);

    if (ranked.length === 0) continue;

    const prec = precisionAtK(ranked, 10);
    const labels = ranked.map((p) => p.humanRelevanceLabel);
    const ndcg = ndcgAtK(labels, 10);

    const sysScores = userPreds.sort((a, b) => a.rank - b.rank).map((p) => p.score);
    const humLabels = userPreds.sort((a, b) => a.rank - b.rank).map((p) => gtMap.get(p.opportunityId)?.humanRelevanceLabel ?? 0);

    const sp = spearman(sysScores, humLabels);

    totalPrec += prec;
    totalNdcg += ndcg;
    userCount++;

    perUser.push({
      userId,
      precisionAt10: prec,
      ndcgAt10: ndcg,
      labelAgreement: labelAgreement(userPreds, gtMap),
      spearman: sp,
    });
  }

  const labelDist: MetricResult['labelDistribution'] = { '0': 0, '1': 0, '2': 0, '3': 0 };
  for (const p of pairs) labelDist[String(p.humanRelevanceLabel) as '0' | '1' | '2' | '3']++;

  return {
    system,
    split: SPLIT,
    totalPairs: predictions.length,
    totalUsers: userCount,
    precisionAt10: userCount ? totalPrec / userCount : 0,
    ndcgAt10: userCount ? totalNdcg / userCount : 0,
    labelAgreement: labelAgreement(predictions, gtMap),
    rankingAgreement: userCount ? perUser.reduce((a, u) => a + u.spearman, 0) / userCount : 0,
    labelDistribution: labelDist,
    perUser,
  };
}

function main() {
  const pairs = filterBySplit(loadDataset(DATASET_PATH), SPLIT);
  const rulePreds = loadPredictions(RULE_PATH, 'rule_based');
  const aiPreds = loadPredictions(AI_PATH, 'ai');

  const rule = computeForSystem('rule_based', pairs, rulePreds);
  const ai = computeForSystem('ai', pairs, aiPreds);

  const warnings: string[] = [];
  if (rule.totalPairs !== pairs.length) warnings.push(`rule_based predictions cover ${rule.totalPairs}/${pairs.length} pairs`);
  if (ai.totalPairs !== pairs.length) warnings.push(`ai predictions cover ${ai.totalPairs}/${pairs.length} pairs`);

  const report: MetricsReport = {
    generatedAt: new Date().toISOString(),
    split: SPLIT,
    datasetSize: pairs.length,
    rule_based: rule,
    ai,
    deltas: {
      precisionAt10: ai.precisionAt10 - rule.precisionAt10,
      ndcgAt10: ai.ndcgAt10 - rule.ndcgAt10,
      labelAgreement: ai.labelAgreement - rule.labelAgreement,
      rankingAgreement: ai.rankingAgreement - rule.rankingAgreement,
    },
    warnings,
  };

  const absOut = resolve(process.cwd(), OUT_PATH);
  mkdirSync(resolve(absOut, '..'), { recursive: true });
  writeFileSync(absOut, JSON.stringify(report, null, 2), 'utf8');

  console.log('=== Evaluation report ===');
  console.log(`Dataset size: ${pairs.length} (split=${SPLIT})`);
  console.log(`rule_based:  P@10=${rule.precisionAt10.toFixed(3)}  NDCG@10=${rule.ndcgAt10.toFixed(3)}  LabelAgree=${(rule.labelAgreement * 100).toFixed(1)}%  Spearman=${rule.rankingAgreement.toFixed(3)}`);
  console.log(`ai:          P@10=${ai.precisionAt10.toFixed(3)}  NDCG@10=${ai.ndcgAt10.toFixed(3)}  LabelAgree=${(ai.labelAgreement * 100).toFixed(1)}%  Spearman=${ai.rankingAgreement.toFixed(3)}`);
  console.log('Deltas (ai - rule_based):');
  console.log(`  P@10:        ${report.deltas.precisionAt10.toFixed(3)}`);
  console.log(`  NDCG@10:     ${report.deltas.ndcgAt10.toFixed(3)}`);
  console.log(`  LabelAgree:  ${(report.deltas.labelAgreement * 100).toFixed(1)}pp`);
  console.log(`  Spearman:    ${report.deltas.rankingAgreement.toFixed(3)}`);
  if (warnings.length) {
    console.log('Warnings:');
    for (const w of warnings) console.log(`  - ${w}`);
  }
  console.log(`\nFull report: ${OUT_PATH}`);
}

main();