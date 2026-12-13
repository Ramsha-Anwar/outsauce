'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { BentoCard } from '@/components/ui/bento-card';
import { StatsGrid } from '@/components/dashboard/StatsGrid';
import { apiClient } from '@/lib/api-client';
import {
  Users,
  Activity,
  Shield,
  BarChart3,
  CreditCard,
  Briefcase,
  Building2,
} from 'lucide-react';

interface AdminRecentUser {
  id: string;
  email: string | null;
  full_name: string | null;
  user_type: string | null;
  created_at: string;
}

interface AdminStats {
  role: 'admin';
  totalUsers: number;
  totalJobsSynced: number;
  activeEmployers: number;
  systemHealth: string;
  recentUsers: AdminRecentUser[];
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const response = await apiClient<AdminStats>('/api/dashboard/stats');
        setData(response);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const statItems = [
    {
      title: 'Total Users',
      value: data?.totalUsers ?? 0,
      icon: Users,
      color: 'red' as const,
    },
    {
      title: 'Jobs Synced',
      value: data?.totalJobsSynced ?? 0,
      icon: Briefcase,
      color: 'blue' as const,
    },
    {
      title: 'Active Employers',
      value: data?.activeEmployers ?? 0,
      icon: Building2,
      color: 'amber' as const,
    },
    {
      title: 'System Health',
      value: data?.systemHealth ?? '99.9%',
      icon: Activity,
      color: 'green' as const,
    },
  ];

  return (
    <div className="space-y-8 pb-8">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 rounded-lg bg-brand-red/10 border border-brand-red/20">
            <Shield className="h-5 w-5 text-brand-red" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-text-main sm:text-4xl">
            Admin Dashboard
          </h1>
        </div>
        <p className="text-base text-text-muted">
          Global overview of the Outsauce platform and system health.
        </p>
      </motion.div>

      <StatsGrid items={statItems} loading={loading} />

      <BentoCard delay={0.35}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-text-main">Recent Registered Users</h2>
          <Link href="/admin/users" className="text-sm font-medium text-brand-red hover:underline">
            View all
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-2 pr-4 font-medium">Name</th>
                <th className="py-2 pr-4 font-medium">Email</th>
                <th className="py-2 pr-4 font-medium">Role</th>
                <th className="py-2 font-medium">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {(data?.recentUsers ?? []).length > 0 ? (
                data!.recentUsers.map((user) => (
                  <tr key={user.id}>
                    <td className="py-2.5 pr-4 font-medium text-text-main">
                      {user.full_name || '—'}
                    </td>
                    <td className="py-2.5 pr-4 text-text-muted">{user.email || '—'}</td>
                    <td className="py-2.5 pr-4 capitalize text-text-muted">
                      {(user.user_type || 'job_seeker').replace('_', ' ')}
                    </td>
                    <td className="py-2.5 text-text-muted">
                      {new Date(user.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-muted-foreground">
                    {loading ? 'Loading recent users...' : 'No recent users found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </BentoCard>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <BentoCard delay={0.4} className="h-full">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-text-main">System Health</h2>
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-500 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                All Systems Operational
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <HealthMetric label="API Server" latency="124ms" />
              <HealthMetric label="Database" latency="45ms" />
              <HealthMetric label="N8N Webhooks" latency="280ms" />
              <HealthMetric label="Mail Server" latency="1.2s" />
            </div>
          </BentoCard>
        </div>

        <div className="lg:col-span-1">
          <BentoCard delay={0.5} className="h-full relative overflow-hidden group/actions">
            <div className="absolute -top-24 -right-24 w-48 h-48 bg-brand-red/20 dark:bg-brand-red/30 rounded-full blur-3xl opacity-50 group-hover/actions:opacity-100 transition-opacity duration-700" />
            <h2 className="text-xl font-bold mb-4 text-text-main relative z-10">Quick Admin Tools</h2>
            <div className="flex flex-col gap-3 relative z-10">
              <AdminToolButton href="/admin/users" label="User Management" icon={<Users className="h-4 w-4" />} />
              <AdminToolButton href="/admin/hunts" label="Hunting Health" icon={<BarChart3 className="h-4 w-4" />} />
              <AdminToolButton href="/admin/billing" label="Billing Overview" icon={<CreditCard className="h-4 w-4" />} />
            </div>
          </BentoCard>
        </div>
      </div>
    </div>
  );
}

type HealthMetricProps = {
  label: string;
  latency: string;
};

function HealthMetric({ label, latency }: HealthMetricProps) {
  return (
    <div className="p-4 rounded-xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.05] dark:border-white/[0.05] flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        <span className="text-sm font-semibold text-text-main">{label}</span>
      </div>
      <span className="text-xs font-medium text-text-muted uppercase">{latency}</span>
    </div>
  );
}

function AdminToolButton({ label, icon, href }: { label: string; icon: React.ReactNode; href: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 w-full p-3.5 rounded-xl bg-white/40 dark:bg-white/[0.02] hover:bg-white/80 dark:hover:bg-white/[0.06] border border-white/50 dark:border-white/5 hover:border-brand-red/30 dark:hover:border-brand-red/40 shadow-sm transition-all duration-300 text-left group"
    >
      <div className="p-2 rounded-lg bg-black/[0.03] dark:bg-white/5 text-text-muted group-hover:bg-brand-red group-hover:text-white group-hover:shadow-[0_0_15px_rgba(196,30,30,0.4)] transition-all duration-300">
        {icon}
      </div>
      <span className="font-semibold text-sm text-text-main group-hover:text-brand-red transition-colors">{label}</span>
    </Link>
  );
}
