# Running the PR-10 Evaluation

This document describes how to run the end-to-end relevance evaluation comparing Outsauce's `rule_based` baseline against the `ai` reranker.

> **Note**: Automated evaluation scripts are not included in this scaffolding PR and will be added in a **PR-10 follow-up**. The script paths listed below are placeholders for that follow-up.

## Prerequisites

1. **Labeled Dataset**:
   - At least **100** labeled `(profile, opportunity)` pairs stored at `eval/datasets/labeled_pairs.json`.
   - Dataset must validate against [`dataset-schema.json`](./dataset-schema.json).
   - Use [`sample-dataset.json`](./sample-dataset.json) for dry-run testing before running on the full dataset.
2. **Environment Variables**:
   - `OPENROUTER_API_KEY` (NVIDIA and Baidu providers)
   - `GEMINI_API_KEY` (if running the `ai` ranker with Gemini)
   - `OPENROUTER_API_KEY` (if running the `ai` ranker with OpenRouter)
   - Record the exact model name and temperature used for reproducibility.
3. **Runtime**:
   - Outsauce project dependencies installed and working in the repository root.

## Step 1: Generate `rule_based` Scores

- **Placeholder script**: `eval/scripts/score-rule-based` (to be added in PR-10 follow-up)
- **Input**: `eval/datasets/labeled_pairs.json` (filtered to the `test` split for final reporting)
- **Process**:
  - Group candidate opportunities per `userId`.
  - Run Outsauce's deterministic `rule_based` ranker on each `(profileSummary, opportunity)` pair.
  - Output predicted scores and rank positions per user to `eval/results/rule_based_predictions.json` (gitignored).

## Step 2: Generate `ai` Scores

- **Placeholder script**: `eval/scripts/score-ai` (to be added in PR-10 follow-up)
- **Input**: `eval/datasets/labeled_pairs.json` (same `test` split and candidate groups as Step 1)
- **Process**:
  - Call NVIDIA via OpenRouter, direct Gemini, and Baidu via OpenRouter as needed to rerank and score candidate opportunities for each `userId`.
  - Log model identifier, prompt version, latency, and any fallback/error counts.
  - Output predicted scores and rank positions per user to `eval/results/ai_predictions.json` (gitignored).

## Step 3: Calculate Metrics

- **Placeholder script**: `eval/scripts/compute-metrics` (to be added in PR-10 follow-up)
- **Inputs**: `eval/datasets/labeled_pairs.json`, `eval/results/rule_based_predictions.json`, and `eval/results/ai_predictions.json`.
- **Metrics to compute** (averaged across all users in the `test` split):
  1. **Precision@10**:
     - Treat `humanRelevanceLabel >= 2` as relevant (`1`) and `< 2` as not relevant (`0`).
     - For each user, take the top 10 ranked opportunities and divide the count of relevant items by 10 (or by total candidates if fewer than 10).
  2. **NDCG@10**:
     - Use the graded `humanRelevanceLabel` (`0`–`3`) at each rank position `1..10`.
     - Compute Discounted Cumulative Gain (DCG@10) and divide by Ideal DCG@10 (IDCG@10) obtained from sorting the user's opportunities by `humanRelevanceLabel` descending.
  3. **Agreement Rate**:
     - **Label Agreement** (per pair): Map the system score (0–100) to a 0–3 label using these bands: 0–24 → 0, 25–49 → 1, 50–74 → 2, 75–100 → 3. Then Agreement = % of pairs where |normalized_system_label - human_label| ≤ 1 (off-by-one tolerance).
     - **Ranking Agreement** (per user): Spearman's rank correlation between the system's ranking and the human label ordering. Report the mean across users.
     - Report BOTH numbers separately.

## Step 4: Compare and Report Results

1. **Compare Systems**: Tabulate `rule_based` vs `ai` on Precision@10, NDCG@10, and Agreement Rate on the `test` split, along with per-system deltas.
2. **Error Analysis**: Inspect cases where `ai` and `rule_based` disagree most strongly, checking the human `rationale` to understand where AI reranking helped or hurt.
3. **Report**: Document the exact dataset size, split counts, model/provider configuration, and observed metrics in the PR-10 evaluation report without extrapolating or cherry-picking results.
