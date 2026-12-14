# Outsauce PR-10 Evaluation

This directory contains scripts and data for comparing AI-assisted job reranking with Outsauce's rule-based baseline.

## Research Question

> **Does AI reranking improve relevance vs rule-based baseline?**

Specifically, for a given user profile and a candidate set of job opportunities, does reranking candidates with an LLM produce top-ranked results that align better with human relevance judgments than the existing deterministic rule-based ranker?

## Methodology

1. **Human-Labeled Relevance Pairs**: Annotators evaluate `(profile, opportunity)` pairs using a standardized 4-point relevance scale (`0` to `3`) defined in [`labeling-guide.md`](labeling-guide.md).
2. **Blinded / Consistent Judging**: Labels are assigned strictly from the anonymized `profileSummary` and opportunity fields (`opportunityTitle`, `opportunityDescriptionExcerpt`, `opportunityLocation`), accompanied by a short written `rationale`.
3. **Dataset Splits**: Labeled pairs are partitioned into `train`, `dev`, and `test` splits so any prompt or weight tuning happens on `train`/`dev` while final comparison is reported on `test`.

## Systems Compared

| System ID | Description |
| :--- | :--- |
| `rule_based` | Deterministic baseline ranker using keyword/skill overlap, role matching, and location rules. |
| `ai` | AI reranker using NVIDIA and Baidu through OpenRouter, with direct Gemini fallback, to score and order candidates against the user profile. |

## Metrics

Evaluation compares `rule_based` and `ai` rankings against human relevance labels using three primary metrics:

- **Precision@10**: Fraction of the top 10 ranked opportunities that are relevant (human label `>= 2`, i.e., good or excellent match).
- **NDCG@10** (Normalized Discounted Cumulative Gain at 10): Measures ranking quality across graded relevance (`0`–`3`), rewarding systems that place `3` (excellent) matches above `2` (good) and `1` (weak) matches near the top.
- **Agreement Rate**: Percentage of pairs or top-ranked selections where the system's relevance decision agrees with the human annotator's relevance threshold (and/or pairwise ordering agreement).

## Dataset Size Target

- **Evaluation data**: See `../../eval/datasets/labeled_pairs.json` and the saved results in `../../eval/results/`. Keep the split and label provenance with any reported metric.
- **Sample**: [`sample-dataset.json`](../../eval/sample-dataset.json) provides 5 illustrative example pairs (easy and hard cases) conforming to [`dataset-schema.json`](../../eval/dataset-schema.json).
- **Working Dataset**: Full annotations are stored locally at `../../eval/datasets/labeled_pairs.json` (gitignored until user/annotator consent and privacy review are complete).

## How to Reproduce

1. **Review the schema**: Inspect [`dataset-schema.json`](../../eval/dataset-schema.json) to understand required fields and constraints.
2. **Label pairs**: Follow [`labeling-guide.md`](labeling-guide.md) to label at least 100 `(profile, opportunity)` pairs and save them to `../../eval/datasets/labeled_pairs.json`.
3. **Run the evaluation**: Follow [`run-eval.md`](run-eval.md) to use the available scoring and metric scripts.

## Directory Contents

- `docs/evaluation/README.md` — Overview of the research question, methodology, systems, metrics, and reproduction steps.
- `eval/dataset-schema.json` — JSON Schema for labeled `(profile, opportunity)` pairs.
- `docs/evaluation/labeling-guide.md` — Annotation rubric, examples, ambiguity handling, and consistency rules.
- `eval/sample-dataset.json` — 5 anonymized example pairs matching the schema.
- `docs/evaluation/run-eval.md` — Step-by-step guide to the available evaluation scripts.

## Running the scripts (T5 — added after scaffolding)

Setup:
    cd eval
    pnpm install

Run sequence:
    # 1. Rule-based scores
    pnpm score-rule-based

    # 2. AI scores (requires OPENROUTER_API_KEY; GEMINI_API_KEY enables the direct Gemini fallback)
    pnpm score-ai

    # 3. Metrics report
    pnpm compute-metrics

Env vars (optional overrides):
    EVAL_SPLIT=test|dev|train|all     (default: test)
    EVAL_DATASET=<path>               (default: ../../eval/datasets/labeled_pairs.json)
    EVAL_OUT_RULE=<path>              (default: eval/results/rule_based_predictions.json)
    EVAL_OUT_AI=<path>                (default: eval/results/ai_predictions.json)
    EVAL_METRICS=<path>               (default: eval/results/metrics.json)

Before running on the full dataset, use the sample dataset as a dry-run:
    $env:EVAL_DATASET = "eval/sample-dataset.json"
    pnpm score-rule-based
    pnpm score-ai
    pnpm compute-metrics
