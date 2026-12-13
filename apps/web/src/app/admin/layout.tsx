import { redirect } from 'next/navigation';
import { AdminSidebar } from '@/components/shared/admin-sidebar';
import { Header } from '@/components/shared/header';
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { createClient } from '@/lib/supabase/server';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { DashboardBackground } from '@/components/dashboard/dashboard-background';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!user) {
    redirect('/login');
  }

  let profile: { is_admin?: boolean | null } | null = null;
  if (session?.access_token) {
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const response = await fetch(`${apiBase}/api/auth/profile`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: 'no-store',
      });
      if (response.ok) profile = await response.json() as { is_admin?: boolean | null };
      else console.warn(`Admin profile check returned ${response.status} for user ${user.id}`);
    } catch (error) {
      console.warn('Admin profile check failed:', error instanceof Error ? error.message : String(error));
    }
  }

  if (profile?.is_admin !== true) {
    redirect('/dashboard');
  }

  return (
    <TooltipProvider>
      <DashboardBackground />
      <ThemeToggle />
      <SidebarProvider>
        <AdminSidebar />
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
