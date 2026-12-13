'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ShieldAlert, KeyRound } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';

export default function SettingsPage() {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleDeleteAccount() {
    setIsDeleting(true);
    setError(null);
    try {
      await apiClient('/api/auth/delete-account', { method: 'POST' });
      await createClient().auth.signOut();
      router.push('/');
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Failed to delete account.');
      setIsDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage your account security and account status.</p>
      </div>
      {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      <Card className="border-border">
        <CardHeader><CardTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-brand-red" />Account Security</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="font-medium text-foreground">Password</p><p className="text-sm text-muted-foreground">Change your password to keep your account secure.</p></div>
          <Link href="/settings/change-password" className={buttonVariants({ variant: 'outline' })}>Change Password</Link>
        </CardContent>
      </Card>
      <Card className="border-destructive/20 bg-destructive/5">
        <CardHeader><CardTitle className="flex items-center gap-2 text-destructive"><ShieldAlert className="h-5 w-5" />Danger Zone</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="font-medium text-foreground">Remove Account</p><p className="text-sm text-muted-foreground">Permanently delete your account and all associated data.</p></div>
          <Dialog>
            <DialogTrigger className={buttonVariants({ variant: 'destructive' })}>Remove Account</DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader><DialogTitle>Are you absolutely sure?</DialogTitle><DialogDescription>This action cannot be undone. This will permanently delete your account and remove your data from our servers.</DialogDescription></DialogHeader>
              <DialogFooter className="mt-4"><DialogClose className={buttonVariants({ variant: 'outline' })}>Cancel</DialogClose><Button variant="destructive" onClick={handleDeleteAccount} disabled={isDeleting}>{isDeleting ? 'Deleting...' : 'Yes, delete my account'}</Button></DialogFooter>
            </DialogContent>
          </Dialog>
        </CardContent>
      </Card>
    </div>
  );
}
