-- Migration: Add match_scores table for AI and Rule-Based ranking
create table public.match_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  score integer not null check (score between 0 and 100),
  reasons jsonb not null default '[]',
  scoring_method text not null,
  model_version text,
  scored_at timestamptz not null default now(),
  
  constraint match_scores_user_id_opportunity_id_key unique (user_id, opportunity_id)
);

-- Create indexes for performance
create index match_scores_user_id_idx on public.match_scores (user_id);
create index match_scores_scored_at_idx on public.match_scores (user_id, scored_at desc);

-- Enable RLS
alter table public.match_scores enable row level security;

-- Policies
create policy "Users can view their own match scores"
  on public.match_scores for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users cannot insert/update/delete match scores directly"
  on public.match_scores for all
  to authenticated
  using (false);