'use client';

import { useEffect, useState } from 'react';
import { BriefcaseBusiness, GraduationCap, LoaderCircle, MapPin } from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { candidateName, candidateReasons, candidateScore, type Candidate } from './types';

export function CandidateDetailModal({ candidate, onClose, onShortlist, shortlisted = false, shortlistLoading = false }: { candidate: Candidate | null; onClose: () => void; onShortlist: (candidate: Candidate) => void; shortlisted?: boolean; shortlistLoading?: boolean }) {
  const [details, setDetails] = useState<Candidate | null>(candidate);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    if (candidate) {
      const selectedCandidate = candidate;
      queueMicrotask(() => {
        if (cancelled) return;
        setLoading(true);
        setError('');
        apiClient<Candidate>(`/api/employers/candidates/${encodeURIComponent(selectedCandidate.id)}`)
          .then((result) => { if (!cancelled) setDetails({ ...selectedCandidate, ...result }); })
          .catch((err: unknown) => { if (!cancelled) setError(err instanceof Error ? err.message : 'Full profile details are unavailable.'); })
          .finally(() => { if (!cancelled) setLoading(false); });
      });
    }
    return () => { cancelled = true; };
  }, [candidate]);

  const visible = candidate && details?.id === candidate.id ? details : candidate;
  const reasons = visible ? candidateReasons(visible) : [];
  return (
    <Dialog open={candidate !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        {candidate && <>
          <DialogHeader>
            <DialogTitle>{candidateName(visible ?? candidate)}</DialogTitle>
            <DialogDescription>{(visible ?? candidate).headline || 'Candidate profile'}</DialogDescription>
          </DialogHeader>
          {loading && <div className="space-y-3" aria-label="Loading candidate details"><Skeleton className="h-5 w-2/3"/><Skeleton className="h-24 w-full"/></div>}
          {error && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">Showing available candidate summary. {error}</p>}
          <div className="space-y-5">
            <div className="flex justify-end"><Button type="button" disabled={shortlisted || shortlistLoading} onClick={() => onShortlist(candidate)}>{shortlistLoading ? 'Saving…' : shortlisted ? 'Shortlisted' : 'Shortlist'}</Button></div>
            {visible?.bio && <p className="whitespace-pre-wrap text-sm leading-relaxed text-text-muted">{visible.bio}</p>}
            <section><h3 className="mb-2 font-semibold">Skills</h3><div className="flex flex-wrap gap-2">{visible?.skills?.length ? visible.skills.map((skill) => <Badge key={skill} variant="secondary">{skill}</Badge>) : <p className="text-sm text-text-muted">No listed skills.</p>}</div></section>
            <section><h3 className="mb-2 flex items-center gap-2 font-semibold"><BriefcaseBusiness className="h-4 w-4"/>Experience</h3>{visible?.experience?.length ? <div className="space-y-3">{visible.experience.map((item, index) => <div key={index} className="border-l-2 border-brand-red/30 pl-3"><p className="font-medium">{item.role || 'Role not specified'}{item.company ? ` · ${item.company}` : ''}</p>{item.duration && <p className="text-xs text-text-muted">{item.duration}</p>}{item.description && <p className="mt-1 text-sm text-text-muted">{item.description}</p>}</div>)}</div> : <p className="text-sm text-text-muted">No experience details available.</p>}</section>
            <section><h3 className="mb-2 flex items-center gap-2 font-semibold"><GraduationCap className="h-4 w-4"/>Education</h3>{visible?.education?.length ? <ul className="space-y-2">{visible.education.map((item, index) => <li key={index} className="text-sm"><span className="font-medium">{item.degree || 'Degree not specified'}</span>{item.institution && <span className="text-text-muted"> · {item.institution}</span>}{item.year && <span className="text-text-muted"> · {item.year}</span>}</li>)}</ul> : <p className="text-sm text-text-muted">No education details available.</p>}</section>
            <section><h3 className="mb-2 font-semibold">Match reasons <span className="font-normal text-text-muted">({candidateScore(visible ?? candidate) === null ? 'N/A' : `${candidateScore(visible ?? candidate)}%`} match)</span></h3>{reasons.length ? <ul className="list-disc space-y-1 pl-5 text-sm text-text-muted">{reasons.map((reason, index) => <li key={`${reason}-${index}`}>{reason}</li>)}</ul> : <p className="text-sm text-text-muted">No match reasons provided.</p>}</section>
            {visible?.is_discoverable === true && <div className="flex flex-wrap gap-2 border-t border-black/5 pt-4 dark:border-white/10">
              {visible.email && <a className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90" href={`mailto:${visible.email}`}>Email</a>}
              {visible.linkedin_url && <a className="inline-flex h-9 items-center rounded-lg border px-4 text-sm font-medium hover:bg-muted" href={visible.linkedin_url} target="_blank" rel="noopener noreferrer">LinkedIn</a>}
            </div>}
            {visible?.location && <p className="flex items-center gap-2 text-sm text-text-muted"><MapPin className="h-4 w-4"/>{visible.location}</p>}
          </div>
          {loading && <span className="sr-only"><LoaderCircle className="animate-spin"/></span>}
        </>}
      </DialogContent>
    </Dialog>
  );
}
