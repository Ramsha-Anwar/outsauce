-- Opportunities are shared; personalized scores live in match_scores.
CREATE INDEX IF NOT EXISTS idx_opportunities_source_key
  ON public.opportunities (source_key);

CREATE INDEX IF NOT EXISTS idx_opportunities_status
  ON public.opportunities (status);

CREATE INDEX IF NOT EXISTS idx_match_scores_user_score
  ON public.match_scores (user_id, score DESC, opportunity_id);

