'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { RefreshCw, Search } from 'lucide-react';

const formatDate = (dateString: string | null) => {
  if (!dateString) return '—';
  return new Date(dateString).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
};

interface Opportunity {
  id: string;
  source_key: string;
  title: string;
  company_name: string | null;
  location: string | null;
  status: string;
  published_at: string | null;
  matchScore?: {
    score: number;
    reasons?: Array<{
      field: string;
      detail: string;
      weight?: number;
    }>;
    method?: string;
  } | null;
}

export default function OpportunitiesPage() {
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  
  const [sourceFilter, setSourceFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 20;

  const hasAutoSynced = useRef(false);

  const fetchOpportunities = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', page.toString());
      params.set('page_size', pageSize.toString());
      if (sourceFilter) params.set('source_key', sourceFilter);
      if (statusFilter) params.set('status', statusFilter);
      if (searchQuery) params.set('q', searchQuery);

      const data = await apiClient<{ items: Opportunity[]; totalCount: number }>(
        `/api/opportunities/ranked?${params.toString()}`
      );
      setOpportunities(data.items);
      setTotalCount(data.totalCount);
    } catch {
      toast.error('Failed to load opportunities');
    } finally {
      setLoading(false);
    }
  }, [page, sourceFilter, statusFilter, searchQuery]);

  const handleSyncAll = useCallback(async (showToast = true) => {
    setSyncing(true);
    let totalSynced = 0;
    let profileKeyword = 'software';

    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      
      if (user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('skills, headline')
          .eq('id', user.id)
          .single();
          
        if (profile) {
          let rawSkills: string[] = profile.skills || [];
          let flatSkills = rawSkills
            .flatMap((s: string) => s.split(','))
            .map((s: string) => s.trim())
            .filter(Boolean);

          if (flatSkills.length > 0) {
             profileKeyword = flatSkills[0];
          } else if (profile.headline) {
             profileKeyword = profile.headline.split(' ')[0];
          }
        }
      }

      const sources = ['himalayas', 'skillzdunya', 'remotive', 'jobicy', 'remoteok', 'arbeitnow'];
      
      // PARALLEL SYNC: Fire all 6 requests at the exact same time to avoid timeout
      const promises = sources.map(sourceKey => 
        apiClient<{ itemsFetched: number }>('/api/opportunities/sync', {
          method: 'POST',
          body: JSON.stringify({ 
            sourceKey, 
            criteria: { keywords: profileKeyword } 
          }),
        }).catch(e => {
          console.error(`Failed to sync ${sourceKey}`, e);
          return { itemsFetched: 0 }; // Return 0 if one fails, so Promise.all doesn't break
        })
      );

      const results = await Promise.all(promises);
      totalSynced = results.reduce((sum, res) => sum + res.itemsFetched, 0);

      if (showToast) {
        toast.success(`Synced ${totalSynced} fresh jobs matching "${profileKeyword}"!`);
      }
      
      fetchOpportunities(); 
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      setSyncing(false);
    }
  }, [fetchOpportunities]);

  useEffect(() => {
    fetchOpportunities();
  }, [fetchOpportunities]);

  useEffect(() => {
    if (totalCount === 0 && !loading && !hasAutoSynced.current) {
      hasAutoSynced.current = true;
      handleSyncAll(false); 
    }
  }, [totalCount, loading, handleSyncAll]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Job Opportunities</h1>
          <p className="text-muted-foreground">Discover profile-matched jobs from 6 global sources.</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => handleSyncAll(true)} disabled={syncing}>
            <RefreshCw className={`mr-2 h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing 6 Sources...' : 'Sync Fresh Jobs'}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                type="search"
                placeholder="Search titles or companies..."
                className="w-full rounded-md border border-input bg-background pl-8 pr-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
              />
            </div>
            <select className="rounded-md border border-input bg-background px-3 py-2 text-sm" value={sourceFilter} onChange={(e) => { setSourceFilter(e.target.value); setPage(1); }}>
              <option value="">All Sources</option>
              <option value="himalayas">Himalayas</option>
              <option value="skillzdunya">SkillzDunya</option>
              <option value="remotive">Remotive</option>
              <option value="jobicy">Jobicy</option>
              <option value="remoteok">RemoteOK</option>
              <option value="arbeitnow">Arbeitnow</option>
            </select>
            <select className="rounded-md border border-input bg-background px-3 py-2 text-sm" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
              <option value="">All Statuses</option>
              <option value="open">Open</option>
              <option value="closed">Closed</option>
              <option value="stale">Stale</option>
            </select>
          </div>
        </CardHeader>
        <CardContent>
          {loading && opportunities.length === 0 ? (
            <div className="space-y-2">
              {[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : opportunities.length === 0 ? (
            <div className="text-center py-12 border rounded-lg border-dashed">
              <h3 className="text-lg font-medium mb-1">No opportunities found</h3>
              <p className="text-muted-foreground text-sm mb-4">Click "Sync Fresh Jobs" to fetch the latest jobs based on your profile.</p>
            </div>
          ) : (
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Company</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Match</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Published</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {opportunities.map((opp) => (
                    <TableRow key={opp.id}>
                      <TableCell className="font-medium max-w-[300px] truncate">
                        <Link href={`/opportunities/${opp.id}`} className="text-primary hover:underline">
                          {opp.title}
                        </Link>
                      </TableCell>
                      <TableCell>{opp.company_name || '—'}</TableCell>
                      <TableCell>{opp.location || '—'}</TableCell>
                      <TableCell>
                        <div className="flex flex-col items-start gap-1">
                          <Badge variant={opp.matchScore ? 'default' : 'secondary'}>
                            Match: {typeof opp.matchScore?.score === 'number' ? `${opp.matchScore.score}%` : 'N/A'}
                          </Badge>
                          {opp.matchScore?.reasons && opp.matchScore.reasons.length > 0 && (
                            <details className="max-w-56 text-xs">
                              <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                                Why this match?
                              </summary>
                              <ul className="mt-1 space-y-1 text-muted-foreground">
                                {opp.matchScore.reasons.map((reason, index) => (
                                  <li key={`${reason.field}-${index}`}>{reason.detail}</li>
                                ))}
                              </ul>
                            </details>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">{opp.source_key}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={opp.status === 'open' ? 'default' : opp.status === 'closed' ? 'destructive' : 'secondary'}>
                          {opp.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {formatDate(opp.published_at)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          
          {!loading && totalCount > 0 && (
            <div className="flex items-center justify-between mt-4">
              <p className="text-sm text-muted-foreground">
                Showing {((page - 1) * pageSize) + 1}–{Math.min(page * pageSize, totalCount)} of {totalCount}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Previous</Button>
                <Button variant="outline" size="sm" onClick={() => setPage(p => p + 1)} disabled={page * pageSize >= totalCount}>Next</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
