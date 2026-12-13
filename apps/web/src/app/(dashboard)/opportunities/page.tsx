"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { RefreshCw, Search, Loader2 } from "lucide-react";
import { OpportunityCard } from "@/components/opportunity-card";
import type { Opportunity } from "@outsauce/shared";

export default function OpportunitiesPage() {
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState("");

  const [sourceFilter, setSourceFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [highMatchOnly, setHighMatchOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 20;

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSavedChange = useCallback((id: string, isSaved: boolean) => {
    setOpportunities((current) =>
      current.map((opportunity) =>
        opportunity.id === id
          ? { ...opportunity, is_saved: isSaved }
          : opportunity,
      ),
    );
  }, []);

  const hasAutoSynced = useRef(false);

  const fetchOpportunities = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", page.toString());
      params.set("page_size", pageSize.toString());
      if (sourceFilter) params.set("source_key", sourceFilter);
      if (statusFilter) params.set("status", statusFilter);
      if (debouncedSearchQuery.trim()) params.set("q", debouncedSearchQuery.trim());
      if (highMatchOnly) params.set("min_match_score", "70");

      const data = await apiClient<{
        items: Opportunity[];
        totalCount: number;
      }>(`/api/opportunities/ranked?${params.toString()}`);
      console.log("Ranked opportunities API response:", data);
      setOpportunities(data.items);
      setTotalCount(data.totalCount);
    } catch (err) {
      if (err instanceof Error && err.message.includes("Session expired")) {
        return;
      }
      toast.error("Failed to load opportunities");
    } finally {
      setLoading(false);
    }
  }, [page, sourceFilter, statusFilter, debouncedSearchQuery, highMatchOnly]);

  const handleSyncAll = useCallback(
    async (showToast = true) => {
      setSyncing(true);
      setSyncStatus("");
      let totalSynced = 0;

      try {
        let skills: string[] = [];
        let roles: string[] = [];

        try {
          const profile = await apiClient<{
            skills?: string[] | null;
            target_roles?: string[] | null;
          }>("/api/auth/profile");

          if (profile) {
            skills = (profile.skills ?? [])
              .flatMap((skill) => skill.split(","))
              .map((skill) => skill.trim())
              .filter(Boolean)
              .slice(0, 3);
            roles = (profile.target_roles ?? [])
              .flatMap((role) => role.split(","))
              .map((role) => role.trim())
              .filter(Boolean)
              .slice(0, 2);
          }
        } catch { /* Keep fallback keyword if profile is unavailable. */ }

        const keywordPairs: string[] = [];
        skills.forEach((skill) => {
          if (roles[0]) keywordPairs.push(`${skill} OR ${roles[0]}`);
        });
        roles.forEach((role) => {
          if (skills[0]) keywordPairs.push(`${skills[0]} OR ${role}`);
        });

        const uniqueKeywords = [...new Set(keywordPairs)].slice(0, 4);
        if (uniqueKeywords.length === 0) {
          uniqueKeywords.push(skills[0] || roles[0] || "Software Developer");
        }

        const sources = [
          "himalayas",
          "skillzdunya",
          "remotive",
          "jobicy",
          "remoteok",
          "arbeitnow",
        ];

        for (let i = 0; i < uniqueKeywords.length; i++) {
          const kw = uniqueKeywords[i];
          setSyncStatus(`Syncing (${i + 1}/${uniqueKeywords.length}): ${kw}...`);

          // PARALLEL SYNC per keyword across all 6 sources
          const promises = sources.map((sourceKey) =>
            apiClient<{ itemsFetched: number; itemsInserted?: number }>(
              "/api/opportunities/sync",
              {
                method: "POST",
                body: JSON.stringify({
                  sourceKey,
                  criteria: { keywords: kw },
                }),
              },
            ).catch((e) => {
              if (e instanceof Error && e.message.includes("Session expired")) {
                throw e;
              }
              console.error(`Failed to sync ${sourceKey}`, e);
              return { itemsFetched: 0, itemsInserted: 0 };
            }),
          );

          const results = await Promise.all(promises);
          totalSynced += results.reduce(
            (sum, res) => sum + (res.itemsInserted ?? res.itemsFetched),
            0,
          );
        }

        if (showToast) {
          toast.success(
            `Synced ${totalSynced} unique jobs using ${uniqueKeywords.length} keyword combinations.`,
          );
        }

        fetchOpportunities();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Sync failed");
      } finally {
        setSyncing(false);
        setSyncStatus("");
      }
    },
    [fetchOpportunities],
  );

  useEffect(() => {
    fetchOpportunities();
  }, [fetchOpportunities]);

  useEffect(() => {
    const hasActiveFilters = Boolean(
      sourceFilter || statusFilter || debouncedSearchQuery.trim() || highMatchOnly,
    );
    if (totalCount === 0 && !loading && !hasAutoSynced.current && !hasActiveFilters) {
      hasAutoSynced.current = true;
      handleSyncAll(false);
    }
  }, [totalCount, loading, handleSyncAll, sourceFilter, statusFilter, debouncedSearchQuery, highMatchOnly]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Job Opportunities
          </h1>
          <p className="text-muted-foreground">
            Discover profile-matched jobs from 6 global sources.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/dashboard/saved"
            className="inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium hover:bg-muted"
          >
            Saved jobs
          </Link>
          <Button onClick={() => handleSyncAll(true)} disabled={syncing}>
            <RefreshCw
              className={`mr-2 h-4 w-4 ${syncing ? "animate-spin" : ""}`}
            />
            {syncing ? syncStatus || "Syncing 6 Sources..." : "Sync Fresh Jobs"}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4">
            <button
              type="button"
              role="switch"
              aria-checked={highMatchOnly}
              onClick={() => {
                setHighMatchOnly((current) => !current);
                setPage(1);
              }}
              className="flex w-fit items-center gap-2 text-sm font-medium"
            >
              <span className={`flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${highMatchOnly ? "bg-primary" : "bg-muted-foreground/40"}`}>
                <span className={`h-4 w-4 rounded-full bg-white transition-transform ${highMatchOnly ? "translate-x-4" : "translate-x-0"}`} />
              </span>
              Show only High Match (70%+)
            </button>
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  type="search"
                  placeholder="Search titles or companies..."
                  className="w-full rounded-md border border-input bg-background pl-8 pr-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
              <select
                className="rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={sourceFilter}
                onChange={(e) => {
                  setSourceFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Sources</option>
                <option value="outsauce_direct">Direct Posts</option>
                <option value="himalayas">Himalayas</option>
                <option value="skillzdunya">SkillzDunya</option>
                <option value="remotive">Remotive</option>
                <option value="jobicy">Jobicy</option>
                <option value="remoteok">RemoteOK</option>
                <option value="arbeitnow">Arbeitnow</option>
              </select>
              <select
                className="rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Statuses</option>
                <option value="open">Open</option>
                <option value="closed">Closed</option>
                <option value="stale">Stale</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-4">
              <div className="flex items-center justify-center gap-2 py-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                <span>Loading filtered opportunities...</span>
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <Skeleton key={i} className="h-48 rounded-3xl" />
                ))}
              </div>
            </div>
          ) : opportunities.length === 0 ? (
            <div className="text-center py-12 border rounded-lg border-dashed">
              <h3 className="text-lg font-medium mb-1">
                {highMatchOnly ? "No high-match opportunities found" : "No opportunities found"}
              </h3>
              <p className="text-muted-foreground text-sm mb-4">
                {highMatchOnly
                  ? "Try turning off the high-match filter or adjusting your search."
                  : <>Click &quot;Sync Fresh Jobs&quot; to fetch the latest jobs based on your profile.</>}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {opportunities.map((opportunity) => (
                <OpportunityCard
                  key={opportunity.id}
                  opportunity={opportunity}
                  onSavedChange={handleSavedChange}
                />
              ))}
            </div>
          )}

          {!loading && totalCount > 0 && (
            <div className="flex items-center justify-between mt-4">
              <p className="text-sm text-muted-foreground">
                Showing {(page - 1) * pageSize + 1}–
                {Math.min(page * pageSize, totalCount)} of {totalCount}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page * pageSize >= totalCount}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
