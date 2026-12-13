'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ProfileEditForm } from '@/components/profile/ProfileEditForm';
import { ProfileView } from '@/components/profile/ProfileView';
import type { ProfileSettings, ProfileUpdatePayload } from '@/components/profile/profile-settings-types';

export default function ProfilePage() {
  const [profile, setProfile] = useState<ProfileSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    apiClient<ProfileSettings & { company_size?: string | null; company_description?: string | null }>('/api/auth/profile')
      .then((data) => { if (!cancelled) { setProfile({ ...data, company_size: data.company_size ?? null, company_description: data.company_description ?? null }); setError(null); } })
      .catch((fetchError) => { if (!cancelled) setError(fetchError instanceof Error ? fetchError.message : 'Could not load your profile.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  async function handleSave(payload: ProfileUpdatePayload) {
    setSaving(true); setSaved(false); setError(null);
    try {
      const data = await apiClient<ProfileSettings>('/api/auth/profile', { method: 'PATCH', body: JSON.stringify(payload) });
      setProfile(data); setEditing(false); setSaved(true);
      window.dispatchEvent(new Event('profile-updated'));
      router.refresh();
      window.setTimeout(() => setSaved(false), 3000);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Failed to save profile changes.');
    } finally { setSaving(false); }
  }

  if (loading) return <div className="mx-auto max-w-3xl space-y-6"><Skeleton className="h-8 w-40" /><Skeleton className="h-80 w-full" /></div>;

  return <div className="mx-auto max-w-3xl space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-bold text-foreground">Profile</h1><p className="mt-1 text-sm text-muted-foreground">View and manage your profile information.</p></div>{saved && <span className="text-sm text-green-600">Changes saved</span>}</div>
    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
    {profile ? (editing ? <ProfileEditForm key={`${profile.id}-${profile.user_type}`} profile={profile} saving={saving} error={error} onCancel={() => { setEditing(false); setError(null); }} onSave={handleSave} /> : <ProfileView profile={profile} onEdit={() => { setError(null); setEditing(true); }} />) : <Card><CardContent className="pt-6 text-sm text-muted-foreground">Profile information is currently unavailable.</CardContent></Card>}
  </div>;
}
