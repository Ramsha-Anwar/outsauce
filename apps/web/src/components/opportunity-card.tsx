"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, LoaderCircle, MapPin } from "lucide-react";
import { toast } from "sonner";
import type { Opportunity } from "@outsauce/shared";
import { apiClient } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

const sourceNames: Record<string, string> = {
  himalayas: "Himalayas",
  skillzdunya: "SkillzDunya",
  remotive: "Remotive",
  jobicy: "Jobicy",
  remoteok: "RemoteOK",
  arbeitnow: "Arbeitnow",
};

export function OpportunityCard({
  opportunity,
  onSavedChange,
}: {
  opportunity: Opportunity;
  onSavedChange?: (id: string, isSaved: boolean) => void;
}) {
  const [isSaved, setIsSaved] = useState(Boolean(opportunity.is_saved));
  const [saving, setSaving] = useState(false);
  const unavailable =
    opportunity.is_active === false || opportunity.status === "closed";

  useEffect(
    () => setIsSaved(Boolean(opportunity.is_saved)),
    [opportunity.is_saved],
  );

  const toggleSaved = async () => {
    const nextSaved = !isSaved;
    setSaving(true);
    try {
      await apiClient(
        `/api/opportunities/${encodeURIComponent(opportunity.id)}/save`,
        {
          method: nextSaved ? "POST" : "DELETE",
        },
      );
      setIsSaved(nextSaved);
      onSavedChange?.(opportunity.id, nextSaved);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not update saved job.",
      );
    } finally {
      setSaving(false);
    }
  };

  const matchReasons = opportunity.matchScore?.reasons?.filter(Boolean) ?? [];
  const sourceKey =
    typeof opportunity.source_key === "string"
      ? opportunity.source_key.toLowerCase()
      : "";
  const sourceLabel =
    opportunity.job_type === "employer_posted"
      ? "Direct Post"
      : (sourceNames[sourceKey] ?? opportunity.source_key ?? "Unknown source");
  const title = opportunity.title || "Untitled opportunity";

  return (
    <Card className={unavailable ? "opacity-60 grayscale-[35%]" : undefined}>
      <CardHeader className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={
                opportunity.job_type === "employer_posted"
                  ? "default"
                  : "outline"
              }
            >
              {sourceLabel}
            </Badge>
            {opportunity.status === "stale" && (
              <Badge variant="secondary">Stale</Badge>
            )}
            {unavailable && <Badge variant="destructive">Closed</Badge>}
          </div>
          <Link
            href={`/opportunities/${encodeURIComponent(opportunity.id)}`}
            className="block truncate text-lg font-semibold text-foreground hover:text-primary hover:underline"
          >
            {title}
          </Link>
          <p className="truncate text-sm text-muted-foreground">
            {opportunity.company_name || "Company not listed"}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <Badge
            variant={
              typeof opportunity.matchScore?.score === "number"
                ? "secondary"
                : "outline"
            }
          >
            Match:{" "}
            {typeof opportunity.matchScore?.score === "number"
              ? `${opportunity.matchScore.score}%`
              : "N/A"}
          </Badge>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`${isSaved ? "Remove saved job" : "Save job"}: ${title}`}
            aria-pressed={isSaved}
            title={isSaved ? "Remove from saved jobs" : "Save job"}
            disabled={saving || (unavailable && !isSaved)}
            onClick={toggleSaved}
          >
            {saving ? (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            ) : (
              <Heart
                className={isSaved ? "fill-current text-rose-600" : ""}
                aria-hidden="true"
              />
            )}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {opportunity.location && (
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <MapPin className="size-4" aria-hidden="true" />
            {opportunity.location}
          </p>
        )}
        {unavailable && (
          <p className="text-sm font-medium text-muted-foreground">
            No longer available
          </p>
        )}
        {matchReasons.length > 0 && (
          <details className="text-sm">
            <summary className="w-fit cursor-pointer text-muted-foreground hover:text-foreground">
              Why this matches you
            </summary>
            <ul className="mt-2 list-inside list-disc space-y-1 text-muted-foreground">
              {matchReasons.map((reason, index) => (
                <li key={`${reason?.field ?? "reason"}-${index}`}>
                  {reason?.detail || "Match detail unavailable"}
                </li>
              ))}
            </ul>
          </details>
        )}
      </CardContent>
    </Card>
  );
}
