'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ProfileSettings, ProfileUpdatePayload, ProfileUserType } from './profile-settings-types';
import { CvUpload } from '@/components/cv/cv-upload';
import type { ParsedCvData } from '@/components/cv/cv-types';
import { toast } from 'sonner';

export function ProfileEditForm({ profile, saving, error, onCancel, onSave }: {
  profile: ProfileSettings;
  saving: boolean;
  error: string | null;
  onCancel: () => void;
  onSave: (payload: ProfileUpdatePayload) => void;
}) {
  const [form, setForm] = useState({
    full_name: profile.full_name ?? '',
    user_type: (profile.user_type === 'employer' ? 'employer' : 'job_seeker') as ProfileUserType,
    headline: profile.headline ?? '', bio: profile.bio ?? '',
    interests: (profile.interests ?? []).join(', '),
    skills: (profile.skills ?? []).join(', '),
    target_roles: (profile.target_roles ?? []).join(', '),
    location: profile.location ?? '', linkedin_url: profile.linkedin_url ?? '',
    website_url: profile.website_url ?? '', is_discoverable: profile.is_discoverable ?? true,
    resume_text: profile.resume_text ?? '', company_name: profile.company_name ?? '',
    company_website: profile.company_website ?? '', industry: profile.industry ?? '',
    company_size: profile.company_size ?? '', company_description: profile.company_description ?? '',
  });
  const isEmployer = form.user_type === 'employer';

  function update(field: keyof typeof form, value: string | boolean) {
    setForm(current => ({ ...current, [field]: value }));
  }

  function handleCvParsed(data: ParsedCvData) {
    const experienceText = data.experience.map(({ role, company, duration, description }) => [role, company, duration, description].filter(Boolean).join(' | ')).filter(Boolean).join('\n');
    const educationText = data.education.map(({ degree, institution, year }) => [degree, institution, year].filter(Boolean).join(' | ')).filter(Boolean).join('\n');
    const resumeText = [data.summary?.trim(), experienceText && `Experience:\n${experienceText}`, educationText && `Education:\n${educationText}`].filter(Boolean).join('\n\n');
    setForm(current => ({ ...current, ...(data.contact?.name ? { full_name: data.contact.name } : {}), ...(data.contact?.linkedin ? { linkedin_url: data.contact.linkedin } : {}), ...(data.summary ? { bio: data.summary } : {}), ...(resumeText ? { resume_text: resumeText } : {}), skills: data.skills.join(', ') }));
    toast.success('CV Parsed! Please review the fields below and click Save.');
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave({
      ...form,
      ...(isEmployer ? { headline: '', bio: '', interests: [], skills: [], target_roles: [], linkedin_url: '', website_url: '', resume_text: '' } : { company_name: '', company_website: '', industry: '', company_size: '', company_description: '' }),
      interests: isEmployer ? [] : form.interests.split(',').map(value => value.trim()).filter(Boolean),
      skills: form.skills.split(',').map(value => value.trim()).filter(Boolean),
      target_roles: form.target_roles.split(',').map(value => value.trim()).filter(Boolean),
    });
  }

  return <Card>
    <CardHeader><CardTitle>Edit Profile</CardTitle></CardHeader>
    <CardContent>
      {error && <Alert variant="destructive" className="mb-5"><AlertDescription>{error}</AlertDescription></Alert>}
      <form onSubmit={handleSubmit} className="space-y-5">
        {!isEmployer && <div className="rounded-xl border border-brand-red/20 bg-brand-red/[0.03] p-4"><h3 className="mb-3 font-semibold">Upload CV to Auto-Fill</h3><CvUpload onParsed={handleCvParsed} /></div>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="user_type">Role</Label><select id="user_type" className="h-10 w-full rounded-md border bg-background px-3" value={form.user_type} onChange={event => update('user_type', event.target.value as ProfileUserType)}><option value="job_seeker">Job Seeker</option><option value="employer">Employer</option></select></div>
          {!isEmployer && <>
            <div className="space-y-2"><Label htmlFor="full_name">Full Name</Label><Input id="full_name" value={form.full_name} onChange={event => update('full_name', event.target.value)} /></div>
            <div className="space-y-2"><Label>Email</Label><p className="rounded-md border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">{profile.email}</p></div>
            <div className="space-y-2"><Label htmlFor="headline">Professional Headline</Label><Input id="headline" value={form.headline} onChange={event => update('headline', event.target.value)} /></div>
          </>}
          <div className="space-y-2"><Label htmlFor="location">{isEmployer ? 'Company Location' : 'Location'}</Label><Input id="location" value={form.location} onChange={event => update('location', event.target.value)} /></div>
        </div>
        {isEmployer ? <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="company_name">Company Name</Label><Input id="company_name" value={form.company_name} onChange={event => update('company_name', event.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="company_website">Company Website</Label><Input id="company_website" type="url" value={form.company_website} onChange={event => update('company_website', event.target.value)} placeholder="https://example.com" /></div>
          <div className="space-y-2"><Label htmlFor="industry">Industry</Label><Input id="industry" value={form.industry} onChange={event => update('industry', event.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="company_size">Company Size</Label><Input id="company_size" value={form.company_size} onChange={event => update('company_size', event.target.value)} placeholder="e.g. 11-50 employees" /></div>
          <div className="space-y-2 sm:col-span-2"><Label htmlFor="company_description">Company Description</Label><Textarea id="company_description" rows={4} value={form.company_description} onChange={event => update('company_description', event.target.value)} /></div>
        </div> : <>
          <div className="space-y-2"><Label htmlFor="bio">Bio</Label><Textarea id="bio" rows={4} value={form.bio} onChange={event => update('bio', event.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="skills">Skills (comma-separated)</Label><Input id="skills" value={form.skills} onChange={event => update('skills', event.target.value)} placeholder="TypeScript, React, PostgreSQL" /></div>
          <div className="space-y-2"><Label htmlFor="target_roles">Target Roles (comma-separated)</Label><Input id="target_roles" value={form.target_roles} onChange={event => update('target_roles', event.target.value)} placeholder="Backend Developer, Data Analyst" /></div>
          <div className="space-y-2"><Label htmlFor="resume_text">Resume</Label><Textarea id="resume_text" rows={6} value={form.resume_text} onChange={event => update('resume_text', event.target.value)} placeholder="Add a resume summary or paste your resume text." /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="linkedin_url">LinkedIn</Label><Input id="linkedin_url" type="url" value={form.linkedin_url} onChange={event => update('linkedin_url', event.target.value)} placeholder="https://linkedin.com/in/..." /></div>
            <div className="space-y-2"><Label htmlFor="website_url">Portfolio</Label><Input id="website_url" type="url" value={form.website_url} onChange={event => update('website_url', event.target.value)} placeholder="https://your-portfolio.com" /></div>
          </div>
          <div className="space-y-2"><Label htmlFor="interests">Interests (comma-separated)</Label><Input id="interests" value={form.interests} onChange={event => update('interests', event.target.value)} /></div>
          <div className="flex items-center gap-2"><Checkbox id="is_discoverable" checked={form.is_discoverable} onCheckedChange={checked => update('is_discoverable', checked === true)} /><Label htmlFor="is_discoverable">Make my profile discoverable</Label></div>
        </>}
        <div className="flex gap-3"><Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Profile'}</Button><Button type="button" variant="outline" onClick={onCancel} disabled={saving}>Cancel</Button></div>
      </form>
    </CardContent>
  </Card>;
}
