'use client';

import { useEffect, useState } from 'react';
import { BriefcaseBusiness, FileText, Users, Shield } from 'lucide-react';
import { StatsGrid } from '@/components/dashboard/StatsGrid';
import { apiClient } from '@/lib/api-client';
import { BentoCard } from '@/components/ui/bento-card';
import Link from 'next/link';

interface AdminAnalytics {
  totalUsers: number;
  totalJobs: number;
  totalApplications: number;
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<AdminAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiClient<AdminAnalytics>('/api/admin/analytics')
      .then(setData)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Could not load overview.'))
      .finally(() => setLoading(false));
  }, []);

  const cards = [
    { title: 'Total Users', value: data?.totalUsers ?? 0, icon: Users, color: 'red' as const },
    { title: 'Total Jobs Posted', value: data?.totalJobs ?? 0, icon: BriefcaseBusiness, color: 'blue' as const },
    { title: 'Total Applications', value: data?.totalApplications ?? 0, icon: FileText, color: 'green' as const },
  ];

  return <div className="space-y-8 pb-8">
    <header className="flex items-center gap-3">
      <div className="rounded-lg border border-brand-red/20 bg-brand-red/10 p-2"><Shield className="h-5 w-5 text-brand-red" /></div>
      <div><h1 className="text-3xl font-extrabold tracking-tight text-text-main">Admin Overview</h1><p className="mt-1 text-sm text-text-muted">Manage marketplace users, jobs, and platform settings.</p></div>
    </header>
    {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
    <StatsGrid items={cards} loading={loading} />
    <div className="grid gap-4 md:grid-cols-3">
      <AdminLink href="/admin/users" title="User Management" detail="Review accounts and roles" />
      <AdminLink href="/admin/jobs" title="Job Management" detail="Moderate employer and external listings" />
      <AdminLink href="/admin/settings" title="Platform Settings" detail="Control external sources and sync limits" />
    </div>
    <BentoCard><h2 className="text-lg font-semibold">Marketplace administration</h2><p className="mt-2 text-sm text-text-muted">Use the management pages to review member accounts, moderate job listings, and configure job source synchronization.</p></BentoCard>
  </div>;
}

function AdminLink({ href, title, detail }: { href: string; title: string; detail: string }) {
  return <Link href={href} className="rounded-xl border border-border/60 bg-card/80 p-5 transition-colors hover:border-brand-red/40"><h2 className="font-semibold text-text-main">{title}</h2><p className="mt-1 text-sm text-text-muted">{detail}</p></Link>;
}
