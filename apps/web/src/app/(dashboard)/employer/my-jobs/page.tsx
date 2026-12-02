import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { EmployerJobsManager } from "@/components/employer/employer-jobs-manager";

export default async function EmployerMyJobsPage() {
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
  return <EmployerJobsManager />;
}
