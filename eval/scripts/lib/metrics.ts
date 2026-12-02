import type { LabeledPair, ScorePrediction } from './types';

const RELEVANCE_THRESHOLD = 2;

export function precisionAtK(
  rankedPairs: LabeledPair[],
  k: number,
): number {
  const top = rankedPairs.slice(0, k);
  if (top.length === 0) return 0;
  const relevant = top.filter((p) => p.humanRelevanceLabel >= RELEVANCE_THRESHOLD).length;
  return relevant / Math.min(k, top.length);
}

export function dcgAtK(labels: number[], k: number): number {
  let sum = 0;
  for (let i = 0; i < Math.min(k, labels.length); i++) {
    sum += (Math.pow(2, labels[i]) - 1) / Math.log2(i + 2);
  }
  return sum;
}

export function ndcgAtK(rankedLabels: number[], k: number): number {
  const dcg = dcgAtK(rankedLabels, k);
  const idealLabels = [...rankedLabels].sort((a, b) => b - a);
  const idcg = dcgAtK(idealLabels, k);
  if (idcg === 0) return 0;
  return dcg / idcg;
}

/** Map score 0-100 -> label 0-3 using agreed bands */
export function scoreToLabel(score: number): 0 | 1 | 2 | 3 {
  if (score < 25) return 0;
  if (score < 50) return 1;
  if (score < 75) return 2;
  return 3;
}

export function labelAgreement(
  predictions: ScorePrediction[],
  groundTruth: Map<string, LabeledPair>,
): number {
  if (predictions.length === 0) return 0;
  let agree = 0;
  for (const p of predictions) {
    const gt = groundTruth.get(p.opportunityId);
    if (!gt) continue;
    const predicted = scoreToLabel(p.score);
    if (Math.abs(predicted - gt.humanRelevanceLabel) <= 1) agree++;
  }
  return agree / predictions.length;
}

/**
 * Spearman rank correlation (ties handled by average ranks).
 * Returns a value in [-1, 1]; 1 means identical ordering.
 */
export function spearman(
  systemScores: number[],
  humanLabels: number[],
): number {
  const n = systemScores.length;
  if (n < 2) return 0;

  const sysRanks = averageRanks(systemScores);
  const humRanks = averageRanks(humanLabels);

  const meanSys = sysRanks.reduce((a, b) => a + b, 0) / n;
  const meanHum = humRanks.reduce((a, b) => a + b, 0) / n;

  let num = 0;
  let denSys = 0;
  let denHum = 0;

  for (let i = 0; i < n; i++) {
    const ds = sysRanks[i] - meanSys;
    const dh = humRanks[i] - meanHum;
    num += ds * dh;
    denSys += ds * ds;
    denHum += dh * dh;
  }
  const den = Math.sqrt(denSys * denHum);
  return den === 0 ? 0 : num / den;
}

function averageRanks(values: number[]): number[] {
  const sorted = values
    .map((v, i) => ({ v, i }))
    .sort((a, b) => a.v - b.v);

  const ranks = new Array<number>(values.length);
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1].v === sorted[i].v) j++;
    const avg = (i + j) / 2 + 1; // 1-based
    for (let k = i; k <= j; k++) ranks[sorted[k].i] = avg;
    i = j + 1;
  }
  return ranks;
}