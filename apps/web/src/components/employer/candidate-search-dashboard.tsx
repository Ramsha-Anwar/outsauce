'use client';

import { useState } from 'react';
import { Search, Users } from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { CandidateCard } from './candidate-card';
import { CandidateDetailModal } from './candidate-detail-modal';
import type { Candidate } from './types';
import { toast } from 'sonner';

type SearchResponse = { candidates?: Candidate[]; totalCount?: number } | Candidate[];

export function CandidateSearchDashboard() {
  const [query, setQuery] = useState('');
  const [skills, setSkills] = useState('');
  const [location, setLocation] = useState('');
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [shortlistedIds, setShortlistedIds] = useState<Set<string>>(() => new Set());
  const [shortlistingId, setShortlistingId] = useState<string | null>(null);

  async function shortlist(candidate: Candidate) {
    if (shortlistedIds.has(candidate.id)) return;
    setShortlistingId(candidate.id);
    try {
      await apiClient(`/api/employers/candidates/${encodeURIComponent(candidate.id)}/shortlist`, { method: 'POST' });
      setShortlistedIds((current) => new Set(current).add(candidate.id));
      toast.success(`${candidate.full_name || candidate.name || 'Candidate'} shortlisted.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not shortlist this candidate.');
    } finally {
      setShortlistingId(null);
    }
  }

  async function search(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setHasSearched(true);
    const params = new URLSearchParams({ page: '1' });
    if (query.trim()) params.set('q', query.trim());
    const skillFilter = skills.split(',').map((skill) => skill.trim()).filter(Boolean).join(',');
    if (skillFilter) params.set('skills', skillFilter);
    if (location.trim()) params.set('location', location.trim());
    try {
      const result = await apiClient<SearchResponse>(`/api/employers/search-candidates?${params.toString()}`);
      const rows = Array.isArray(result) ? result : result?.candidates ?? [];
      setCandidates(rows);
      setTotalCount(Array.isArray(result) ? rows.length : result?.totalCount ?? rows.length);
    } catch (err) {
      setCandidates([]);
      setTotalCount(0);
      setError(err instanceof Error ? err.message : 'Candidate search is unavailable. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return <div className="mx-auto max-w-7xl space-y-7">
    <header>
      <p className="text-sm font-medium uppercase tracking-[0.16em] text-brand-red">Employer workspace</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-text-main">Find your next great hire</h1>
      <p className="mt-2 text-text-muted">Search candidate profiles by role, skills, and location.</p>
    </header>

    <form onSubmit={(event) => void search(event)} className="space-y-4 rounded-2xl border border-black/5 bg-white/70 p-4 shadow-sm dark:border-white/10 dark:bg-white/[0.03] sm:p-6">
      <label className="relative block">
        <span className="sr-only">Search candidates</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-text-muted"/>
        <Input aria-label="Search candidates by role or keywords" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search candidates (e.g. React Developer)" className="h-12 pl-10" />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1.5"><span className="text-sm font-medium">Skills</span><Input aria-label="Filter by skills" value={skills} onChange={(event) => setSkills(event.target.value)} placeholder="React, Node.js"/><span className="text-xs text-text-muted">Separate skills with commas.</span></label>
        <label className="space-y-1.5"><span className="text-sm font-medium">Location</span><Input aria-label="Filter by location" value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Lahore, Pakistan"/></label>
      </div>
      <div className="flex justify-end"><Button type="submit" disabled={loading} className="w-full sm:w-auto"><Search className="mr-2 h-4 w-4"/>{loading ? 'Searching...' : 'Search candidates'}</Button></div>
    </form>

    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
    {loading ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading candidates">{Array.from({ length: 6 }, (_, index) => <div key={index} className="space-y-4 rounded-2xl border p-5"><div className="flex gap-3"><Skeleton className="h-10 w-10 rounded-full"/><div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/3"/><Skeleton className="h-3 w-1/2"/></div></div><Skeleton className="h-8 w-full"/><Skeleton className="h-10 w-full"/></div>)}</div>
      : candidates.length > 0 ? <section aria-live="polite" aria-label="Candidate search results" className="space-y-4">
        <div className="flex items-center justify-between"><h2 className="text-lg font-semibold text-text-main">Candidates</h2><p className="text-sm text-text-muted">{totalCount} found</p></div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">{candidates.map((candidate) => <CandidateCard key={candidate.id} candidate={candidate} onView={setSelected} onShortlist={shortlist} shortlisted={shortlistedIds.has(candidate.id)} shortlistLoading={shortlistingId === candidate.id}/>)}</div>
      </section>
      : <div className="rounded-2xl border border-dashed border-black/10 px-5 py-14 text-center dark:border-white/10" aria-live="polite">
        <Users className="mx-auto h-9 w-9 text-text-muted/60"/>
        <h2 className="mt-3 font-semibold text-text-main">{hasSearched ? 'No candidates found' : 'Start with a candidate search'}</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-text-muted">{hasSearched ? 'Try a different keyword, skill, or location.' : 'Enter a role or add filters above to see matching candidate profiles.'}</p>
      </div>}
    <CandidateDetailModal candidate={selected} onClose={() => setSelected(null)} onShortlist={shortlist} shortlisted={selected ? shortlistedIds.has(selected.id) : false} shortlistLoading={selected ? shortlistingId === selected.id : false}/>
  </div>;
}
