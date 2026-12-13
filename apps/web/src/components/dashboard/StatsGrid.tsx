"use client";

import { StatsCard, type StatsCardProps } from "./StatsCard";

interface StatsGridProps {
  items: StatsCardProps[];
  loading?: boolean;
}

export function StatsGrid({ items, loading = false }: StatsGridProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <StatsCard key={item.title} {...item} loading={loading} />
      ))}
    </div>
  );
}
