"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Briefcase, Eye, Plus, UserCheck, Users } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { StatsGrid } from "@/components/dashboard/StatsGrid";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface EmployerStatsResponse {
  role: "employer";
  activeJobs: number;
  totalApplicants: number;
  shortlistedCandidates: number;
  profileViews: number;
}

interface RecentCandidate {
  id: string;
  fullName?: string | null;
  headline?: string | null;
  location?: string | null;
  matchScore?: number;
}

export function EmployerDashboardStats() {
  const [stats, setStats] = useState<EmployerStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [recentApplicants, setRecentApplicants] = useState<RecentCandidate[]>([]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [statsRes, candidatesRes] = await Promise.all([
          apiClient<EmployerStatsResponse>("/api/dashboard/stats"),
          apiClient<{ candidates?: RecentCandidate[]; items?: RecentCandidate[] }>(
            "/api/employers/candidates",
          ).catch(() => null),
        ]);

        if (active && statsRes && statsRes.role === "employer") {
          setStats(statsRes);
        }
        if (active && candidatesRes) {
          const list = candidatesRes.candidates ?? candidatesRes.items ?? [];
          setRecentApplicants(list.slice(0, 5));
        }
      } catch {
        // Keep zero-state fallback.
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const statItems = [
    {
      title: "Active Jobs",
      value: stats?.activeJobs ?? 0,
      icon: Briefcase,
      color: "blue" as const,
    },
    {
      title: "Total Applicants",
      value: stats?.totalApplicants ?? 0,
      icon: Users,
      color: "default" as const,
    },
    {
      title: "Shortlisted",
      value: stats?.shortlistedCandidates ?? 0,
      icon: UserCheck,
      color: "green" as const,
    },
    {
      title: "Profile Views",
      value: stats?.profileViews ?? 0,
      icon: Eye,
      color: "amber" as const,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Employer Dashboard</h1>
          <p className="text-muted-foreground">
            Track your active postings, applicants, and candidate pipeline.
          </p>
        </div>
        <Link href="/employer/post-job">
          <Button className="gap-2">
            <Plus className="h-4 w-4" />
            Post a New Job
          </Button>
        </Link>
      </div>

      <StatsGrid items={statItems} loading={loading} />

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recent Applicants</CardTitle>
        </CardHeader>
        <CardContent>
          {recentApplicants.length > 0 ? (
            <div className="divide-y divide-border">
              {recentApplicants.map((candidate) => (
                <div
                  key={candidate.id}
                  className="flex items-center justify-between py-3 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {candidate.fullName || "Candidate"}
                    </p>
                    <p className="text-muted-foreground">
                      {candidate.headline || candidate.location || "Available for roles"}
                    </p>
                  </div>
                  {typeof candidate.matchScore === "number" && (
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {candidate.matchScore}% Match
                    </span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed py-8 text-center">
              <p className="font-medium text-sm">Coming Soon</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Direct applicant tracking will appear here as candidates apply to your job posts.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
