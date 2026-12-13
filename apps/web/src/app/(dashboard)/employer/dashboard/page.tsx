import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CandidateSearchDashboard } from "@/components/employer/candidate-search-dashboard";
import { EmployerDashboardStats } from "@/components/employer/employer-dashboard-stats";
import { EmployerJobsOverview } from "@/components/employer/employer-jobs-overview";

export default async function EmployerDashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase
    .from("profiles")
    .select("user_type")
    .eq("id", user.id)
    .maybeSingle();
  if (profile?.user_type !== "employer") redirect("/dashboard");
  return (
    <div className="space-y-8">
      <EmployerDashboardStats />
      <EmployerJobsOverview />
      <CandidateSearchDashboard />
    </div>
  );
}
