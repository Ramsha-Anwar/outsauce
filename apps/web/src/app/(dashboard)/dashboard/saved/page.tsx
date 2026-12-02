"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { OpportunityCard } from "@/components/opportunity-card";
import type {
  SavedOpportunitiesResponse,
  SavedOpportunityItem,
} from "@outsauce/shared";

export default function SavedOpportunitiesPage() {
  const [items, setItems] = useState<SavedOpportunityItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadSaved = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const result = await apiClient<SavedOpportunitiesResponse>(
        `/api/opportunities/saved?page=${page}&page_size=20`,
      );
      setItems(result.items ?? []);
      setTotalCount(result.totalCount ?? 0);
      setPageSize(result.pageSize ?? 20);
    } catch (cause) {
      setError(true);
      toast.error(
        cause instanceof Error ? cause.message : "Could not load saved jobs.",
      );
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadSaved();
  }, [loadSaved]);

  const handleSavedChange = (id: string, isSaved: boolean) => {
    if (isSaved) return;
    setItems((current) => current.filter((item) => item.opportunity.id !== id));
    const nextCount = Math.max(0, totalCount - 1);
    setTotalCount(nextCount);
    const lastPage = Math.max(1, Math.ceil(nextCount / pageSize));
    if (page > lastPage) setPage(lastPage);
  };

  const pages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Saved Jobs</h1>
          <p className="text-muted-foreground">
            Jobs you saved from across the unified feed.
          </p>
        </div>
        <Link
          href="/opportunities"
          className="text-sm font-medium text-primary hover:underline"
        >
          Browse opportunities
        </Link>
      </div>

      {loading ? (
        <div
          className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
          aria-label="Loading saved jobs"
        >
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-48 rounded-3xl" />
          ))}
        </div>
      ) : error ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <p className="text-muted-foreground">
              Saved jobs could not be loaded.
            </p>
            <Button variant="outline" onClick={() => void loadSaved()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : items.length === 0 && totalCount === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <h2 className="text-lg font-semibold">No saved jobs yet.</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Use the heart on an opportunity to save it here.
            </p>
            <Button
              className="mt-4"
              nativeButton={false}
              render={<Link href="/opportunities" />}
            >
              Explore jobs
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {items.map((item) => (
              <OpportunityCard
                key={item.id}
                opportunity={{ ...item.opportunity, is_saved: true }}
                onSavedChange={handleSavedChange}
              />
            ))}
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Showing {totalCount === 0 ? 0 : (page - 1) * pageSize + 1}–
              {Math.min(page * pageSize, totalCount)} of {totalCount}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page <= 1}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setPage((current) => Math.min(pages, current + 1))
                }
                disabled={page >= pages}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
