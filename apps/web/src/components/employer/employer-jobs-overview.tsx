"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { BriefcaseBusiness, Clock3, Users } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { EmployerJob, EmployerJobsResponse } from "./job-types";

export function EmployerJobsOverview() {
  const [jobs, setJobs] = useState<EmployerJob[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadAllJobs() {
      try {
        const first = await apiClient<EmployerJobsResponse>(
          "/api/employers/jobs?page=1&page_size=100",
        );
        const allJobs = [...first.items];
        const pageCount = Math.ceil(
          first.totalCount / Math.max(1, first.pageSize),
        );
        for (let page = 2; page <= pageCount; page += 1) {
          const next = await apiClient<EmployerJobsResponse>(
            `/api/employers/jobs?page=${page}&page_size=100`,
          );
          allJobs.push(...next.items);
        }
        if (active) {
          setJobs(allJobs);
          setTotalCount(first.totalCount);
        }
      } catch {
        if (active) setJobs([]);
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadAllJobs();
    return () => {
      active = false;
    };
  }, []);

  const activeCount = jobs.filter((job) => job.is_active).length;
  const staleCount = jobs.filter(
    (job) => job.is_active && job.status === "stale",
  ).length;

  return (
    <section className="mb-8 space-y-4" aria-label="Employer job management">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.16em] text-brand-red">
            Employer workspace
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-text-main">
            Your job posts
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Post direct opportunities and manage their lifecycle.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/employer/my-jobs"
            className="inline-flex h-9 items-center rounded-lg border px-3 text-sm font-medium hover:bg-muted"
          >
            Manage My Jobs
          </Link>
          <Link
            href="/employer/post-job"
            className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Post a New Job
          </Link>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={<BriefcaseBusiness className="size-4" />}
          label="Total posts"
          value={totalCount}
          loading={loading}
        />
        <StatCard
          icon={<BriefcaseBusiness className="size-4" />}
          label="Total active posts"
          value={activeCount}
          loading={loading}
        />
        <StatCard
          icon={<Clock3 className="size-4" />}
          label="Stale posts"
          value={staleCount}
          loading={loading}
        />
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <Users className="size-4 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">Applicants</p>
              <Badge variant="outline" className="mt-1">
                Coming later
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

function StatCard({
  icon,
  label,
  value,
  loading,
}: {
  icon: ReactNode;
  label: string;
  value: number;
  loading: boolean;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        {icon}
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{label}</p>
          {loading ? (
            <Skeleton className="mt-1 h-6 w-12" />
          ) : (
            <p className="text-xl font-semibold">{value}</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
