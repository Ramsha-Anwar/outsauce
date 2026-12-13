export interface CandidateExperience {
  role?: string | null;
  company?: string | null;
  duration?: string | null;
  description?: string | null;
}

export interface CandidateEducation {
  degree?: string | null;
  institution?: string | null;
  year?: string | null;
}

export interface Candidate {
  id: string;
  full_name?: string | null;
  name?: string | null;
  avatar_url?: string | null;
  headline?: string | null;
  skills?: string[] | null;
  location?: string | null;
  matchScore?: number | { score?: number } | null;
  match_score?: number | null;
  matchReasons?: Array<string | { detail?: string; reason?: string }> | null;
  match_reasons?: Array<string | { detail?: string; reason?: string }> | null;
  is_discoverable?: boolean;
  email?: string | null;
  linkedin_url?: string | null;
  bio?: string | null;
  experience?: CandidateExperience[] | null;
  education?: CandidateEducation[] | null;
  extracted_experience?: CandidateExperience[] | null;
  extracted_education?: CandidateEducation[] | null;
}

export function candidateName(candidate: Candidate): string {
  return candidate.full_name || candidate.name || 'Candidate';
}

export function candidateScore(candidate: Candidate): number | null {
  const score = typeof candidate.matchScore === 'number'
    ? candidate.matchScore
    : candidate.matchScore?.score ?? candidate.match_score;
  return typeof score === 'number' && Number.isFinite(score)
    ? Math.max(0, Math.min(100, Math.round(score)))
    : null;
}

export function candidateReasons(candidate: Candidate): string[] {
  const reasons = candidate.matchReasons ?? candidate.match_reasons ?? [];
  return reasons.map((reason) => typeof reason === 'string' ? reason : reason.detail || reason.reason || '').filter(Boolean);
}
