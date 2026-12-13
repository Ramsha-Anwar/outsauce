import { AppSidebar } from '@/components/shared/app-sidebar';
import { Header } from '@/components/shared/header';
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { createClient } from '@/lib/supabase/server';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { DashboardBackground } from '@/components/dashboard/dashboard-background';
import { redirect } from 'next/navigation';
import { Toaster } from 'sonner';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (authError) {
    console.warn('Dashboard layout could not verify the Supabase user:', authError.message);
  }

  if (sessionError) {
    console.warn('Dashboard layout could not read the Supabase session:', sessionError.message);
  }

  if (user && session?.access_token) {
    let onboardingIncomplete = false;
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
        };
        onboardingIncomplete = profile.onboarding_completed !== true;
      } else {
        console.warn(
          `Dashboard layout could not fetch profile for user ${user.id}: API returned ${response.status}`,
        );
      }
    } catch (profileError) {
      const message = profileError instanceof Error ? profileError.message : String(profileError);
      console.warn(`Dashboard layout profile check failed for user ${user.id}: ${message}`);
    }

    if (onboardingIncomplete) {
      redirect('/onboarding');
    }
  }

  return (
    <TooltipProvider>
      <DashboardBackground />
      <ThemeToggle />
      <Toaster position="top-right" richColors closeButton />
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset className="bg-transparent">
          <Header userEmail={user?.email} />
          <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
            <div className="mx-auto max-w-7xl">
              {children}
            </div>
          </main>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
