"use client";

import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface StatsCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  trend?: string;
  color?: "default" | "green" | "blue" | "amber" | "red";
  progress?: number;
  loading?: boolean;
}

const ACCENT_STYLES: Record<
  NonNullable<StatsCardProps["color"]>,
  { iconBox: string; value: string }
> = {
  default: {
    iconBox: "bg-primary/10 text-primary border-primary/20",
    value: "text-foreground",
  },
  green: {
    iconBox: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    value: "text-emerald-600 dark:text-emerald-400",
  },
  blue: {
    iconBox: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
    value: "text-blue-600 dark:text-blue-400",
  },
  amber: {
    iconBox: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
    value: "text-amber-600 dark:text-amber-400",
  },
  red: {
    iconBox: "bg-brand-red/10 text-brand-red border-brand-red/20",
    value: "text-brand-red",
  },
};

export function StatsCard({
  title,
  value,
  icon: Icon,
  trend,
  color = "default",
  progress,
  loading = false,
}: StatsCardProps) {
  const accent = ACCENT_STYLES[color];

  if (loading) {
    return (
      <Card className="border border-border/60 bg-card/80">
        <CardContent className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-9 w-9 rounded-lg" />
          </div>
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-3 w-24" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border border-border/60 bg-card/80 transition-colors hover:border-border">
      <CardContent className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <div
            className={cn(
              "flex h-9 w-9 items-center justify-center rounded-lg border",
              accent.iconBox,
            )}
          >
            <Icon className="h-4 w-4" />
          </div>
        </div>

        <div className="flex items-baseline justify-between gap-2">
          <span className={cn("text-2xl font-bold tracking-tight", accent.value)}>
            {value}
          </span>
          {trend && (
            <span className="text-xs font-medium text-muted-foreground">
              {trend}
            </span>
          )}
        </div>

        {typeof progress === "number" && (
          <Progress
            value={Math.max(0, Math.min(100, progress))}
            className="pt-1"
            aria-label={`${title}: ${progress}%`}
          />
        )}
      </CardContent>
    </Card>
  );
}
