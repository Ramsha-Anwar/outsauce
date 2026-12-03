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
    const { data: profile } = await supabase
      .from('profiles')
      .select('onboarding_completed, user_type')
      .eq('id', user.id)
      .maybeSingle();

    data.profileComplete = profile?.onboarding_completed === true;
    data.userType = profile?.user_type ?? 'job_seeker';
  }

  return <DashboardClient data={data} />;
}
