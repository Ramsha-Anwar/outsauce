'use client';

import { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api-client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { BarChart3, BriefcaseBusiness, Bookmark, Users } from 'lucide-react';

interface QualityStats {
  users: { jobSeekers: number; employers: number };
  opportunities: { external: number; employerPosted: number };
  totalSaves: number;
  evaluationMetrics: {
    labelAgreement: { ai: string; ruleBased: string };
    ndcgAt10: { ruleBased: string; ai: string };
    spearmanRank: { ai: string; ruleBased: string };
  };
}

export default function AdminQualityPage() {
  const [data, setData] = useState<QualityStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchQualityStats() {
      try {
        const response = await apiClient<QualityStats>(
          '/api/admin/quality-stats',
        );
        setData(response);
      } catch (fetchError) {
        setError(
          fetchError instanceof Error
            ? fetchError.message
            : 'Could not load data quality stats.',
        );
      } finally {
        setLoading(false);
      }
    }
    void fetchQualityStats();
  }, []);

  const cards = data
    ? [
        {
          label: 'Job Seekers',
          value: data.users.jobSeekers,
          icon: Users,
          detail: 'Registered job seeker profiles',
        },
        {
          label: 'Employers',
          value: data.users.employers,
          icon: Users,
          detail: 'Registered employer profiles',
        },
        {
          label: 'External Opportunities',
          value: data.opportunities.external,
          icon: BriefcaseBusiness,
          detail: 'Active opportunities from sources',
        },
        {
          label: 'Employer Posted',
          value: data.opportunities.employerPosted,
          icon: BriefcaseBusiness,
          detail: 'Active employer listings',
        },
        {
          label: 'Total Saves',
          value: data.totalSaves,
          icon: Bookmark,
          detail: 'Saved opportunities',
        },
      ]
    : [];

  const metrics = data
    ? [
        {
          name: 'Label Agreement',
          ai: data.evaluationMetrics.labelAgreement.ai,
          ruleBased: data.evaluationMetrics.labelAgreement.ruleBased,
        },
        {
          name: 'NDCG@10',
          ai: data.evaluationMetrics.ndcgAt10.ai,
          ruleBased: data.evaluationMetrics.ndcgAt10.ruleBased,
        },
        {
          name: 'Spearman Rank',
          ai: data.evaluationMetrics.spearmanRank.ai,
          ruleBased: data.evaluationMetrics.spearmanRank.ruleBased,
        },
      ]
    : [];

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-text-main">
          AI Quality Check
        </h1>
        <p className="mt-2 text-text-muted">
          Live marketplace health and historical AI evaluation results.
        </p>
      </header>

      <section aria-labelledby="system-health-heading" className="space-y-4">
        <div>
          <h2
            id="system-health-heading"
            className="flex items-center gap-2 text-xl font-semibold text-text-main"
          >
            <BarChart3 className="h-5 w-5 text-brand-red" /> System Health
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Counts queried live from the database.
          </p>
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/5 p-4 text-sm text-red-600">
            Failed to load system health: {error}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {loading
            ? Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-36 w-full rounded-2xl" />
              ))
            : cards.map(({ label, value, icon: Icon, detail }) => (
                <Card key={label}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-text-muted">
                      {label}
                    </CardTitle>
                    <Icon className="h-4 w-4 text-brand-red" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-text-main">
                      {value.toLocaleString()}
                    </div>
                    <p className="mt-1 text-xs text-text-muted">{detail}</p>
                  </CardContent>
                </Card>
              ))}
        </div>
      </section>

      <section aria-labelledby="evaluation-heading" className="space-y-4">
        <div>
          <h2
            id="evaluation-heading"
            className="text-xl font-semibold text-text-main"
          >
            AI Evaluation Results
          </h2>
          <p className="mt-1 text-sm text-text-muted">
            Historical evaluation metrics comparing AI and rule-based ranking.
          </p>
        </div>

        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead className="border-b border-black/10 bg-black/[0.02] dark:border-white/10 dark:bg-white/[0.03]">
                <tr>
                  <th scope="col" className="px-6 py-4 font-semibold">Metric</th>
                  <th scope="col" className="px-6 py-4 font-semibold">AI</th>
                  <th scope="col" className="px-6 py-4 font-semibold">Rule-Based</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/5">
                {loading
                  ? Array.from({ length: 3 }).map((_, index) => (
                      <tr key={index}>
                        <td className="px-6 py-4"><Skeleton className="h-5 w-32" /></td>
                        <td className="px-6 py-4"><Skeleton className="h-5 w-20" /></td>
                        <td className="px-6 py-4"><Skeleton className="h-5 w-20" /></td>
                      </tr>
                    ))
                  : metrics.map((metric) => (
                      <tr key={metric.name}>
                        <th scope="row" className="px-6 py-4 font-medium text-text-main">
                          {metric.name}
                        </th>
                        <td className="px-6 py-4 text-text-main">{metric.ai}</td>
                        <td className="px-6 py-4 text-text-muted">{metric.ruleBased}</td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
          {!loading && !data && !error && (
            <p className="p-6 text-sm text-text-muted">No evaluation data available.</p>
          )}
        </Card>
      </section>
    </div>
  );
}
