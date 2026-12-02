import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { JobPostForm } from "@/components/employer/job-post-form";

export default async function EmployerPostJobPage() {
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
    <div className="mx-auto max-w-3xl space-y-5">
      <Link
        href="/employer/dashboard"
        className="text-sm text-primary hover:underline"
      >
        ← Employer dashboard
      </Link>
      <Card>
        <CardHeader>
          <CardTitle>Post a job</CardTitle>
        </CardHeader>
        <CardContent>
          <JobPostForm />
        </CardContent>
      </Card>
    </div>
  );
}
