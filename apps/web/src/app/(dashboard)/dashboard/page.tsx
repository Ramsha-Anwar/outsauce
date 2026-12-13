import { createClient } from '@/lib/supabase/server';
import { DashboardClient, type DashboardData } from './client-page';

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const data: DashboardData = {
    userName: user?.user_metadata?.full_name,
    userType: 'job_seeker',
    profileComplete: false,
  };

  if (user) {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (session?.access_token) {
      try {
        const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
        const response = await fetch(`${apiBase}/api/auth/profile`, {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
          cache: 'no-store',
        });

        if (response.ok) {
          const profile = (await response.json()) as {
            onboarding_completed?: boolean | null;
            user_type?: string | null;
          };
          data.profileComplete = profile.onboarding_completed === true;
          data.userType = profile.user_type === 'employer' ? 'employer' : 'job_seeker';
        } else {
          console.warn(`Dashboard profile request returned ${response.status}`);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.warn(`Dashboard profile request failed: ${message}`);
      }
    }
  }

  return <DashboardClient data={data} />;
}
