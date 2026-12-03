import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { CandidateSearchDashboard } from '@/components/employer/candidate-search-dashboard';

export default async function EmployerSearchPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('user_type')
    .eq('id', user.id)
    .maybeSingle();

  if (profile?.user_type !== 'employer') redirect('/dashboard');

  return <CandidateSearchDashboard />;
}
