"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";

export function EmployerRouteAuth({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  console.log("Auth Loading:", isLoading);
  console.log("Auth Role:", (user as (User & { role?: string }) | null)?.role);

  useEffect(() => {
    const supabase = createClient();
    let mounted = true;
    async function loadUser() {
      const { data, error } = await supabase.auth.getUser();
      if (!mounted) return;
      setUser(error ? null : data.user);
      setIsLoading(false);
    }
    void loadUser();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((
      _event: AuthChangeEvent,
      session: Session | null,
    ) => {
      if (!mounted) return;
      setUser(session?.user ?? null);
      setIsLoading(false);
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!isLoading && user === null) router.replace("/login");
  }, [isLoading, user, router]);

  if (isLoading || user === null) {
    return <div className="mx-auto max-w-7xl space-y-4 p-6" role="status" aria-label="Checking authentication">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-40 w-full" />
    </div>;
  }

  return children;
}
