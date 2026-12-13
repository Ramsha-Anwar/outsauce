'use client';

import { MapPin, UserRound } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { candidateName, candidateScore, type Candidate } from './types';

function scoreClass(score: number | null) {
  if (score === null) return 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300';
  if (score > 80) return 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300';
  if (score >= 60) return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300';
  return 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-300';
}

export function CandidateCard({ candidate, onView, onShortlist, shortlisted = false, shortlistLoading = false }: { candidate: Candidate; onView: (candidate: Candidate) => void; onShortlist: (candidate: Candidate) => void; shortlisted?: boolean; shortlistLoading?: boolean }) {
  const name = candidateName(candidate);
  const score = candidateScore(candidate);
  const initials = name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase();
  return (
    <Card className="group h-full gap-4 p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg">
      <CardHeader className="flex-row items-center gap-3 px-0">
        <Avatar size="lg" aria-label={`${name} profile photo`}>
          {candidate.avatar_url && <AvatarImage src={candidate.avatar_url} alt="" />}
          <AvatarFallback>{initials || <UserRound className="h-4 w-4" />}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold text-text-main">{name}</h2>
          <p className="truncate text-sm text-text-muted">{candidate.headline || 'Candidate'}</p>
        </div>
        <Badge variant="outline" className={scoreClass(score)}>{score === null ? 'Match N/A' : `${score}% Match`}</Badge>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3 px-0">
        <div className="flex min-h-10 flex-wrap content-start gap-1.5">
          {(candidate.skills ?? []).slice(0, 3).map((skill) => <Badge key={skill} variant="secondary">{skill}</Badge>)}
          {!candidate.skills?.length && <span className="text-sm text-text-muted">No listed skills</span>}
        </div>
        <p className="flex items-center gap-1.5 text-sm text-text-muted"><MapPin className="h-4 w-4 shrink-0"/>{candidate.location || 'Location not specified'}</p>
        {candidate.is_discoverable === true && <div className="space-y-1 text-xs text-text-muted opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
          {candidate.email && <p className="truncate">{candidate.email}</p>}
          {candidate.linkedin_url && <p className="truncate">{candidate.linkedin_url}</p>}
        </div>}
      </CardContent>
      <CardFooter className="px-0 pb-0">
        <div className="flex w-full gap-2">
          <Button type="button" variant="outline" className="flex-1" aria-label={`View profile of ${name}`} onClick={() => onView(candidate)}>View Profile</Button>
          <Button type="button" className="flex-1" disabled={shortlisted || shortlistLoading} onClick={() => onShortlist(candidate)}>{shortlistLoading ? 'Saving…' : shortlisted ? 'Shortlisted' : 'Shortlist'}</Button>
        </div>
      </CardFooter>
    </Card>
  );
}
