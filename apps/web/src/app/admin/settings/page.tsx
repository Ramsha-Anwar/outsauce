'use client';

import { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api-client';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';

const sourceOptions = [
  { key: 'remoteok', label: 'RemoteOK Sync' },
  { key: 'himalayas', label: 'Himalayas Sync' },
  { key: 'skillzdunya', label: 'SkillzDunya Sync' },
  { key: 'remotive', label: 'Remotive Sync' },
  { key: 'jobicy', label: 'Jobicy Sync' },
  { key: 'arbeitnow', label: 'Arbeitnow Sync' },
];

interface PlatformSettings {
  enabledSources: Record<string, boolean>;
  maxJobsPerSync: number;
}

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    apiClient<PlatformSettings>('/api/admin/settings')
      .then(setSettings)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Could not load settings.'))
      .finally(() => setLoading(false));
  }, []);

  async function save() {
    if (!settings) return;
    setSaving(true); setError(''); setSaved(false);
    try {
      const updated = await apiClient<PlatformSettings>('/api/admin/settings', { method: 'POST', body: JSON.stringify(settings) });
      setSettings(updated); setSaved(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save settings.');
    } finally { setSaving(false); }
  }

  return <div className="mx-auto max-w-3xl space-y-6">
    <header><h1 className="text-3xl font-bold">Platform Settings</h1><p className="mt-1 text-sm text-muted-foreground">Control external job sources and sync limits.</p></header>
    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
    {saved && <p role="status" className="text-sm text-emerald-600">Platform settings saved.</p>}
    {loading || !settings ? <Skeleton className="h-96 w-full" /> : <>
      <Card><CardHeader><CardTitle>External job sources</CardTitle><CardDescription>Disabled sources will be skipped by scheduled and manual sync requests.</CardDescription></CardHeader><CardContent className="space-y-4">
        {sourceOptions.map(({ key, label }) => <label key={key} className="flex items-center justify-between gap-4 rounded-lg border p-3"><span className="font-medium">Enable {label}</span><input type="checkbox" checked={settings.enabledSources[key] ?? true} onChange={(event) => setSettings((current) => current ? { ...current, enabledSources: { ...current.enabledSources, [key]: event.target.checked } } : current)} aria-label={`Enable ${label}`} className="h-4 w-4 accent-brand-red" /></label>)}
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Sync limits</CardTitle><CardDescription>Maximum external jobs retained from each source sync.</CardDescription></CardHeader><CardContent className="space-y-2"><Label htmlFor="maxJobsPerSync">Maximum jobs per sync</Label><Input id="maxJobsPerSync" type="number" min={1} max={100} value={settings.maxJobsPerSync} onChange={(event) => setSettings((current) => current ? { ...current, maxJobsPerSync: Number(event.target.value) } : current)} /></CardContent></Card>
      <div className="flex justify-end"><Button disabled={saving || settings.maxJobsPerSync < 1 || settings.maxJobsPerSync > 100} onClick={() => void save()}>{saving ? 'Saving…' : 'Save settings'}</Button></div>
    </>}
  </div>;
}
