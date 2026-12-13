import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { JobPostForm } from "@/components/employer/job-post-form";

export default function EmployerPostJobPage() {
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
