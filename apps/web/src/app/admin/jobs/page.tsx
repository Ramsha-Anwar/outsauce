'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '@/lib/api-client';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface AdminJob {
  id: string;
  title: string;
  company_name: string | null;
  source_key: string;
  job_type: string;
  status: string;
  is_active: boolean;
  location: string | null;
  created_at: string;
}

export default function AdminJobsPage() {
  const [jobs, setJobs] = useState<AdminJob[]>([]);
  const [source, setSource] = useState('all');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const suffix = source === 'all' ? '' : `?source=${source}`;
      setJobs(await apiClient<AdminJob[]>(`/api/admin/jobs${suffix}`));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load jobs.');
    } finally {
      setLoading(false);
    }
  }, [source]);

  useEffect(() => { void loadJobs(); }, [loadJobs]);

  async function deleteJob(job: AdminJob) {
    if (!window.confirm(`Delete “${job.title}” permanently?`)) return;
    setBusyId(job.id);
    try {
      await apiClient(`/api/admin/jobs/${encodeURIComponent(job.id)}`, { method: 'DELETE' });
      setJobs((current) => current.filter((item) => item.id !== job.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete this job.');
    } finally {
      setBusyId('');
    }
  }

  return <div className="space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-3xl font-bold">Job Management</h1><p className="mt-1 text-sm text-muted-foreground">Review employer-posted and externally synced jobs.</p></div>
      <div className="w-52"><Select value={source} onValueChange={(value) => value && setSource(value)}><SelectTrigger aria-label="Filter jobs by source"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All jobs</SelectItem><SelectItem value="external">External</SelectItem><SelectItem value="employer">Employer posted</SelectItem></SelectContent></Select></div>
    </header>
    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
    <Card><CardHeader><CardTitle className="text-lg">Jobs ({jobs.length})</CardTitle></CardHeader><CardContent>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b text-muted-foreground"><th className="p-3">Title</th><th className="p-3">Company</th><th className="p-3">Source</th><th className="p-3">Status</th><th className="p-3">Created</th><th className="p-3">Action</th></tr></thead>
        <tbody className="divide-y">{jobs.map((job) => <tr key={job.id}><td className="max-w-64 p-3 font-medium">{job.title}</td><td className="p-3">{job.company_name || '—'}</td><td className="p-3"><Badge variant="outline">{job.job_type === 'employer_posted' ? 'Employer' : job.source_key}</Badge></td><td className="p-3">{job.is_active ? job.status : 'inactive'}</td><td className="whitespace-nowrap p-3">{new Date(job.created_at).toLocaleDateString()}</td><td className="p-3"><Button size="sm" variant="destructive" disabled={busyId === job.id} onClick={() => void deleteJob(job)}>{busyId === job.id ? 'Deleting…' : 'Delete'}</Button></td></tr>)}
          {!loading && jobs.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">No jobs found for this filter.</td></tr>}
          {loading && <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">Loading jobs…</td></tr>}
        </tbody></table></div>
    </CardContent></Card>
  </div>;
}
