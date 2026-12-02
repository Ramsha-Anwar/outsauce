"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Edit3, LoaderCircle, Plus, RotateCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiClient } from "@/lib/api-client";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { JobPostForm } from "./job-post-form";
import type { EmployerJob, EmployerJobsResponse } from "./job-types";

const PAGE_SIZE = 20;

function statusVariant(status: string, active: boolean) {
  if (!active) return "destructive" as const;
  if (status === "open") return "default" as const;
  return "secondary" as const;
}

export function EmployerJobsManager() {
  const [jobs, setJobs] = useState<EmployerJob[]>([]);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedJob, setSelectedJob] = useState<EmployerJob | null>(null);
  const [deleteJob, setDeleteJob] = useState<EmployerJob | null>(null);
  const [busyJobId, setBusyJobId] = useState("");

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await apiClient<EmployerJobsResponse>(
        `/api/employers/jobs?page=${page}&page_size=${PAGE_SIZE}`,
      );
      setJobs(result.items ?? []);
      setTotalCount(result.totalCount ?? 0);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not load your jobs.",
      );
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  const updateJob = (updated: EmployerJob) => {
    setJobs((current) =>
      current.map((job) => (job.id === updated.id ? updated : job)),
    );
    setSelectedJob(null);
  };

  async function renew(job: EmployerJob) {
    setBusyJobId(job.id);
    try {
      const updated = await apiClient<EmployerJob>(
        `/api/employers/jobs/${encodeURIComponent(job.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({}),
        },
      );
      updateJob(updated);
      toast.success("Job renewed and marked open.");
    } catch (cause) {
      toast.error(
        cause instanceof Error ? cause.message : "Could not renew this job.",
      );
    } finally {
      setBusyJobId("");
    }
  }

  async function softDelete() {
    if (!deleteJob) return;
    const job = deleteJob;
    setBusyJobId(job.id);
    try {
      await apiClient(`/api/employers/jobs/${encodeURIComponent(job.id)}`, {
        method: "DELETE",
      });
      setJobs((current) =>
        current.map((item) =>
          item.id === job.id
            ? { ...item, is_active: false, status: "closed" }
            : item,
        ),
      );
      setDeleteJob(null);
      toast.success("Job closed. It remains in your management list.");
    } catch (cause) {
      toast.error(
        cause instanceof Error ? cause.message : "Could not close this job.",
      );
    } finally {
      setBusyJobId("");
    }
  }

  const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My Jobs</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your direct job posts and renew stale listings.
          </p>
        </div>
        <Button
          nativeButton={false}
          render={<Link href="/employer/post-job" />}
        >
          <Plus className="mr-2 size-4" aria-hidden="true" /> Post a New Job
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div
          className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
          aria-label="Loading your jobs"
        >
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-52 rounded-3xl" />
          ))}
        </div>
      ) : jobs.length === 0 && totalCount === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
            <h2 className="text-lg font-semibold">
              You haven&apos;t posted any jobs yet.
            </h2>
            <p className="text-sm text-muted-foreground">
              Create a direct job post to reach candidates in the unified feed.
            </p>
            <Button
              nativeButton={false}
              render={<Link href="/employer/post-job" />}
            >
              Create your first job
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {jobs.map((job) => {
              const inactive = !job.is_active;
              return (
                <Card
                  key={job.id}
                  className={inactive ? "opacity-65" : undefined}
                >
                  <CardHeader className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <Badge variant={statusVariant(job.status, job.is_active)}>
                        {job.status === "open"
                          ? "Open"
                          : job.status === "stale"
                            ? "Stale"
                            : "Closed"}
                      </Badge>
                      {!job.is_active && (
                        <Badge variant="outline">Inactive</Badge>
                      )}
                    </div>
                    <div>
                      <CardTitle className="line-clamp-2">
                        {job.title}
                      </CardTitle>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {job.company_name}
                      </p>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">
                      {job.location || "Location not specified"}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedJob(job)}
                      >
                        <Edit3 className="mr-1.5 size-3.5" aria-hidden="true" />{" "}
                        Edit
                      </Button>
                      {job.is_active && job.status === "stale" && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busyJobId === job.id}
                          onClick={() => void renew(job)}
                        >
                          {busyJobId === job.id ? (
                            <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
                          ) : (
                            <RotateCw
                              className="mr-1.5 size-3.5"
                              aria-hidden="true"
                            />
                          )}
                          Renew
                        </Button>
                      )}
                      {job.is_active && (
                        <Button
                          variant="destructive"
                          size="sm"
                          disabled={busyJobId === job.id}
                          onClick={() => setDeleteJob(job)}
                        >
                          <Trash2
                            className="mr-1.5 size-3.5"
                            aria-hidden="true"
                          />{" "}
                          Close
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Showing {(page - 1) * PAGE_SIZE + 1}–
              {Math.min(page * PAGE_SIZE, totalCount)} of {totalCount}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pageCount}
                onClick={() =>
                  setPage((current) => Math.min(pageCount, current + 1))
                }
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      <Dialog
        open={selectedJob !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedJob(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit job post</DialogTitle>
            <DialogDescription>
              Update your listing. Saving changes renews it and marks it open.
            </DialogDescription>
          </DialogHeader>
          {selectedJob && (
            <JobPostForm
              key={selectedJob.id}
              job={selectedJob}
              onSaved={updateJob}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteJob !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteJob(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Close this job post?</DialogTitle>
            <DialogDescription>
              This soft-closes “{deleteJob?.title}”. It stays in your list, and
              saved-job records are retained.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteJob(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={Boolean(busyJobId)}
              onClick={() => void softDelete()}
            >
              {busyJobId === deleteJob?.id && (
                <LoaderCircle className="mr-2 size-4 animate-spin" />
              )}
              Close job
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
