"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { BentoCard } from "@/components/ui/bento-card";
import { StatsGrid } from "@/components/dashboard/StatsGrid";
import { apiClient } from "@/lib/api-client";
import {
  Briefcase,
  Bell,
  Eye,
  UserRound,
  CheckCircle2,
  ArrowRight,
  Target,
  Bookmark,
  User,
  UserCheck,
  Users,
} from "lucide-react";
import Link from "next/link";

export interface DashboardData {
  userName?: string;
  userType?: string;
  profileComplete: boolean;
}

interface JobSeekerStatsResponse {
  role: "job_seeker";
  totalOpportunities: number;
  highMatches: number;
  savedJobs: number;
  profileCompletion: number;
}

interface EmployerStatsResponse {
  role: "employer";
  activeJobs: number;
  totalApplicants: number;
  shortlisted: number;
  profileViews: number;
}

type DashboardStatsResponse = JobSeekerStatsResponse | EmployerStatsResponse;

export function DashboardClient({ data }: { data: DashboardData }) {
  const [stats, setStats] = useState<DashboardStatsResponse | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadStats() {
      try {
        const res = await apiClient<DashboardStatsResponse>("/api/dashboard/stats");
        if (active && res && res.role === data.userType) {
          setStats(res);
        }
      } catch {
        // Keep zero-state fallback if stats fail to load.
      } finally {
        if (active) setStatsLoading(false);
      }
    }
    void loadStats();
    return () => {
      active = false;
    };
  }, [data.userType]);

  const jobSeekerStats = stats?.role === "job_seeker" ? stats : null;
  const jobSeekerStatItems = [
    {
      title: "Total Jobs Synced",
      value: jobSeekerStats?.totalOpportunities ?? 0,
      icon: Briefcase,
      color: "blue" as const,
    },
    {
      title: "High Matches (70%+)",
      value: jobSeekerStats?.highMatches ?? 0,
      icon: Target,
      color: "green" as const,
    },
    {
      title: "Saved Jobs",
      value: jobSeekerStats?.savedJobs ?? 0,
      icon: Bookmark,
      color: "amber" as const,
    },
    {
      title: "Profile Strength",
      value: `${jobSeekerStats?.profileCompletion ?? (data.profileComplete ? 100 : 0)}%`,
      icon: User,
      color: "default" as const,
      progress: jobSeekerStats?.profileCompletion ?? (data.profileComplete ? 100 : 0),
    },
  ];

  const employerStats = stats?.role === "employer" ? stats : null;
  const statItems = data.userType === "employer"
    ? [
        { title: "Active Jobs", value: employerStats?.activeJobs ?? 0, icon: Briefcase, color: "blue" as const },
        { title: "Total Applicants", value: employerStats?.totalApplicants ?? 0, icon: Users, color: "default" as const },
        { title: "Shortlisted", value: employerStats?.shortlisted ?? 0, icon: UserCheck, color: "green" as const },
        { title: "Profile Views", value: employerStats?.profileViews ?? 0, icon: Eye, color: "amber" as const },
      ]
    : jobSeekerStatItems;

  return (
    <div className="space-y-8 pb-8">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        <h1 className="text-3xl font-extrabold tracking-tight text-text-main sm:text-4xl">
          Welcome back{data.userName ? `, ${data.userName}` : ''}
        </h1>
        <p className="mt-2 text-base text-text-muted">
          Here is what&apos;s happening with your account today.
        </p>
      </motion.div>

      <StatsGrid items={statItems} loading={statsLoading} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <BentoCard delay={0.5} className="h-full">
            <h2 className="text-xl font-bold mb-6 text-text-main">
              {data.userType === 'employer' ? 'For Your Hiring Team' : 'Getting Started'}
            </h2>
            <div className="space-y-6">
              <Step
                number={1}
                title="Set up your profile"
                description="Add your details so your marketplace profile is ready."
                isCompleted={data.profileComplete}
                href="/settings/profile"
              />
              {data.userType === 'employer' ? (
                <>
                  <Step number={2} title="Post a job" description="Share an opening with candidates." href="/employer/post-job" />
                  <Step number={3} title="Search candidates" description="Find people who fit your role." href="/employer/search" />
                  <Step number={4} title="Manage job posts" description="Review and update your listings." href="/employer/my-jobs" />
                </>
              ) : (
                <>
                  <Step number={2} title="Find your next role" description="Browse opportunities from employers." href="/opportunities" />
                  <Step number={3} title="Save jobs" description="Keep promising opportunities close at hand." href="/dashboard/saved" />
                  <Step number={4} title="Stay up to date" description="Check messages and activity in your notifications." href="/notifications" />
                </>
              )}
            </div>
          </BentoCard>
        </div>

        <div className="lg:col-span-1">
          <BentoCard delay={0.6} className="h-full relative overflow-hidden group/actions">
            <div className="absolute -top-24 -right-24 w-48 h-48 bg-brand-red/20 dark:bg-brand-red/30 rounded-full blur-3xl opacity-50 group-hover/actions:opacity-100 transition-opacity duration-700" />
            <h2 className="text-xl font-bold mb-4 text-text-main relative z-10">Quick Actions</h2>
            <div className="flex flex-col gap-3 relative z-10">
              {data.userType === 'employer' ? (
                <>
                  <ActionButton label="Employer Dashboard" icon={<Briefcase className="h-4 w-4" />} href="/employer/dashboard" />
                  <ActionButton label="My Job Posts" icon={<Briefcase className="h-4 w-4" />} href="/employer/my-jobs" />
                  <ActionButton label="Search Candidates" icon={<UserRound className="h-4 w-4" />} href="/employer/search" />
                </>
              ) : (
                <>
                  <ActionButton label="Find Jobs" icon={<Briefcase className="h-4 w-4" />} href="/opportunities" />
                  <ActionButton label="Saved Jobs" icon={<Briefcase className="h-4 w-4" />} href="/dashboard/saved" />
                  <ActionButton label="Notifications" icon={<Bell className="h-4 w-4" />} href="/notifications" />
                </>
              )}
            </div>
          </BentoCard>
        </div>
      </div>
    </div>
  );
}

type StepProps = {
  number: number;
  title: string;
  description: string;
  isCompleted?: boolean;
  href?: string;
};

function Step({ number, title, description, isCompleted = false, href }: StepProps) {
  const content = (
    <div className={`group flex items-start gap-4 ${href ? 'cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 p-3 -m-3 rounded-xl transition-colors' : ''}`}>
      <div className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border transition-all duration-300 shadow-sm ${
        isCompleted
          ? 'border-brand-red bg-brand-red text-white shadow-[0_0_15px_rgba(196,30,30,0.3)]'
          : 'border-black/10 dark:border-white/10 bg-white dark:bg-black/40 text-text-muted group-hover:border-brand-red/50 group-hover:text-brand-red group-hover:shadow-[0_0_10px_rgba(196,30,30,0.2)]'
      }`}>
        {isCompleted ? <CheckCircle2 className="h-4 w-4" /> : <span className="text-sm font-medium">{number}</span>}
      </div>
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <p className={`text-base font-semibold transition-colors ${isCompleted ? 'text-text-muted line-through' : href ? 'group-hover:text-brand-red' : 'text-text-main'}`}>{title}</p>
          {href && !isCompleted && <ArrowRight className="h-4 w-4 text-brand-red opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300" />}
        </div>
        <p className="text-sm text-text-muted mt-1">{description}</p>
      </div>
    </div>
  );

  if (href) {
    return <Link href={href}>{content}</Link>;
  }

  return content;
}

type ActionButtonProps = {
  label: string;
  icon: React.ReactNode;
  href?: string;
};

function ActionButton({ label, icon, href }: ActionButtonProps) {
  const content = (
    <button className="flex items-center gap-3 w-full p-3.5 rounded-xl bg-white/40 dark:bg-white/[0.02] hover:bg-white/80 dark:hover:bg-white/[0.06] border border-white/50 dark:border-white/5 hover:border-brand-red/30 dark:hover:border-brand-red/40 shadow-sm transition-all duration-300 text-left group">
      <div className="p-2 rounded-lg bg-black/[0.03] dark:bg-white/5 text-text-muted group-hover:bg-brand-red group-hover:text-white group-hover:shadow-[0_0_15px_rgba(196,30,30,0.4)] transition-all duration-300">
        {icon}
      </div>
      <span className="font-semibold text-sm text-text-main group-hover:text-brand-red transition-colors">{label}</span>
    </button>
  );

  if (href) {
    return <Link href={href} className="block w-full">{content}</Link>;
  }
  return content;
}
