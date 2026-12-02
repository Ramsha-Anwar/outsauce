'use client';

import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { apiClient } from '@/lib/api-client';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';
import type { ParsedCvData } from '@/components/cv/cv-types';

export function ProfileAutoFill({ data, onSkip, onSaved }: { data: ParsedCvData; onSkip: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<ParsedCvData>(data);
  const [newSkill, setNewSkill] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    setSaving(true);
    setError('');
    try {
      // The authenticated profile API persists the supported skills field.
      await apiClient('/api/auth/profile', { method: 'PATCH', body: JSON.stringify({ skills: form.skills }) });
      // CV fields use the user's Supabase session and profiles RLS, scoped to their own row.
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Please sign in again before saving your profile.');
      const { error: updateError } = await supabase.from('profiles').update({
        extracted_skills: form.skills,
        extracted_experience: form.experience,
        extracted_education: form.education,
      }).eq('id', user.id);
      if (updateError) throw new Error(updateError.message);
      toast.success('Profile details saved.');
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your profile. Please retry.');
    } finally {
      setSaving(false);
    }
  }

  const updateExperience = (index: number, key: keyof ParsedCvData['experience'][number], value: string) => setForm((current) => ({ ...current, experience: current.experience.map((item, i) => i === index ? { ...item, [key]: value } : item) }));
  const updateEducation = (index: number, key: keyof ParsedCvData['education'][number], value: string) => setForm((current) => ({ ...current, education: current.education.map((item, i) => i === index ? { ...item, [key]: value } : item) }));

  return <div className="space-y-5">
    <div>
      <h3 className="text-lg font-semibold">Review your profile details</h3>
      <p className="text-sm text-text-muted">Edit the extracted details before saving them to your profile.</p>
    </div>
    <Card className="gap-3 py-4">
      <CardHeader><CardTitle>Skills</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">{form.skills.map((skill, index) => <Badge key={`${skill}-${index}`} variant="secondary" className="gap-1">{skill}<button aria-label={`Remove ${skill}`} onClick={() => setForm((current) => ({ ...current, skills: current.skills.filter((_, i) => i !== index) }))}><X className="h-3 w-3" /></button></Badge>)}</div>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const value = newSkill.trim(); if (value) setForm((current) => ({ ...current, skills: [...current.skills, value] })); setNewSkill(''); }}><Input aria-label="Add a skill" value={newSkill} onChange={(e) => setNewSkill(e.target.value)} placeholder="Add a skill"/><Button type="submit" variant="outline" size="icon" aria-label="Add skill"><Plus className="h-4 w-4"/></Button></form>
      </CardContent>
    </Card>
    <Card className="gap-3 py-4">
      <CardHeader><CardTitle>Experience</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {form.experience.map((item, index) => <div key={index} className="space-y-2 rounded-xl border border-black/10 p-3 dark:border-white/10">
          <div className="grid gap-2 sm:grid-cols-2"><Input aria-label="Role" placeholder="Role" value={item.role ?? ''} onChange={(e) => updateExperience(index, 'role', e.target.value)}/><Input aria-label="Company" placeholder="Company" value={item.company ?? ''} onChange={(e) => updateExperience(index, 'company', e.target.value)}/><Input aria-label="Duration" placeholder="Duration" value={item.duration ?? ''} onChange={(e) => updateExperience(index, 'duration', e.target.value)}/><Input aria-label="Description" placeholder="Description" value={item.description ?? ''} onChange={(e) => updateExperience(index, 'description', e.target.value)}/></div>
          <Button variant="ghost" size="sm" onClick={() => setForm((current) => ({ ...current, experience: current.experience.filter((_, i) => i !== index) }))}>Remove experience</Button>
        </div>)}
        <Button variant="outline" size="sm" onClick={() => setForm((current) => ({ ...current, experience: [...current.experience, { role: '', company: '', duration: '', description: '' }] }))}><Plus className="mr-1 h-4 w-4"/>Add experience</Button>
      </CardContent>
    </Card>
    <Card className="gap-3 py-4">
      <CardHeader><CardTitle>Education</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {form.education.map((item, index) => <div key={index} className="space-y-2 rounded-xl border border-black/10 p-3 dark:border-white/10">
          <div className="grid gap-2 sm:grid-cols-3"><Input aria-label="Degree" placeholder="Degree" value={item.degree ?? ''} onChange={(e) => updateEducation(index, 'degree', e.target.value)}/><Input aria-label="Institution" placeholder="Institution" value={item.institution ?? ''} onChange={(e) => updateEducation(index, 'institution', e.target.value)}/><Input aria-label="Year" placeholder="Year" value={item.year ?? ''} onChange={(e) => updateEducation(index, 'year', e.target.value)}/></div>
          <Button variant="ghost" size="sm" onClick={() => setForm((current) => ({ ...current, education: current.education.filter((_, i) => i !== index) }))}>Remove education</Button>
        </div>)}
        <Button variant="outline" size="sm" onClick={() => setForm((current) => ({ ...current, education: [...current.education, { degree: '', institution: '', year: '' }] }))}><Plus className="mr-1 h-4 w-4"/>Add education</Button>
      </CardContent>
    </Card>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button variant="outline" onClick={onSkip}>Skip</Button><Button disabled={saving} onClick={() => void save()}>{saving ? 'Saving...' : 'Save Profile'}</Button></div>
  </div>;
}
