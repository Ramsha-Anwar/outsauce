'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from 'next-themes';
import { EtherealDust } from '@/components/EtherealDust';
import { OutsauceLogo } from '@/components/OutsauceLogo';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { apiClient } from '@/lib/api-client';
import { CvUpload } from '@/components/cv/cv-upload';
import type { ParsedCvData } from '@/components/cv/cv-types';
import {
  User,
  Briefcase,
  Sparkles,
  Link2,
  ChevronRight,
  ChevronLeft,
  Check,
  Rocket,
} from 'lucide-react';

const slideVariants = {
  enter: (dir: number) => ({ x: dir > 0 ? 60 : -60, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit:  (dir: number) => ({ x: dir > 0 ? -60 : 60, opacity: 0 }),
};

export default function OnboardingPage() {
  const router = useRouter();
  const { theme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [checkingOnboarding, setCheckingOnboarding] = useState(true);
  const [redirecting, setRedirecting] = useState(false);
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    full_name: '',
    user_type: 'job_seeker',
    headline: '',
    bio: '',
    location: '',
    interests: '',
    skills: '',
    target_roles: '',
    experience_level: '',
    resume_text: '',
    linkedin_url: '',
    website_url: '',
    is_discoverable: true,
    company_name: '',
    company_website: '',
    industry: '',
    company_size: '',
    company_description: '',
  });

  useEffect(() => {
    setMounted(true);

    let cancelled = false;
    apiClient<{
      onboarding_completed?: boolean;
      full_name?: string | null;
      user_type?: string | null;
      headline?: string | null;
      bio?: string | null;
      location?: string | null;
      interests?: string[] | null;
      skills?: string[] | null;
      target_roles?: string[] | null;
      experience_level?: string | null;
      resume_text?: string | null;
      linkedin_url?: string | null;
      website_url?: string | null;
      is_discoverable?: boolean | null;
      company_name?: string | null;
      company_website?: string | null;
      industry?: string | null;
      company_size?: string | null;
      company_description?: string | null;
    }>('/api/auth/profile')
      .then(profile => {
        if (cancelled) return;
        setForm(current => ({
          ...current,
          full_name: profile.full_name ?? current.full_name,
          user_type: profile.user_type === 'employer' ? 'employer' : current.user_type,
          headline: profile.headline ?? current.headline,
          bio: profile.bio ?? current.bio,
          location: profile.location ?? current.location,
          interests: (profile.interests ?? []).join(', '),
          skills: (profile.skills ?? []).join(', '),
          target_roles: (profile.target_roles ?? []).join(', '),
          experience_level: profile.experience_level ?? current.experience_level,
          resume_text: profile.resume_text ?? current.resume_text,
          linkedin_url: profile.linkedin_url ?? current.linkedin_url,
          website_url: profile.website_url ?? current.website_url,
          is_discoverable: profile.is_discoverable ?? current.is_discoverable,
          company_name: profile.company_name ?? current.company_name,
          company_website: profile.company_website ?? current.company_website,
          industry: profile.industry ?? current.industry,
          company_size: profile.company_size ?? current.company_size,
          company_description: profile.company_description ?? current.company_description,
        }));
        if (profile?.onboarding_completed === true && !cancelled) {
          setRedirecting(true);
          router.replace('/dashboard');
        }
      })
      .catch(checkError => {
        console.error('Could not check onboarding status:', checkError);
      })
      .finally(() => {
        if (!cancelled) setCheckingOnboarding(false);
      });

    return () => {
      cancelled = true;
    };
  }, [router]);

  const isLight = theme === 'light';
  const steps = [
    { id: 1, label: 'Welcome', icon: User },
    { id: 2, label: form.user_type === 'employer' ? 'Company' : 'About You', icon: Briefcase },
    { id: 3, label: form.user_type === 'employer' ? 'About Company' : 'Expertise', icon: Sparkles },
    { id: 4, label: 'Finish Up', icon: Link2 },
  ];

  function handleCvParsed(data: ParsedCvData) {
    const experienceText = data.experience
      .map(({ role, company, duration, description }) =>
        [role, company, duration, description].filter(Boolean).join(' | '),
      )
      .filter(Boolean)
      .join('\n');
    const educationText = data.education
      .map(({ degree, institution, year }) =>
        [degree, institution, year].filter(Boolean).join(' | '),
      )
      .filter(Boolean)
      .join('\n');
    const resumeText = [
      data.summary?.trim(),
      experienceText && `Experience:\n${experienceText}`,
      educationText && `Education:\n${educationText}`,
    ].filter(Boolean).join('\n\n');

    setForm(current => ({
      ...current,
      skills: data.skills.join(', '),
      ...(data.summary ? { bio: data.summary } : {}),
      ...(resumeText ? { resume_text: resumeText } : {}),
      ...(data.contact?.linkedin ? { linkedin_url: data.contact.linkedin } : {}),
    }));
  }

  function update(field: string, value: string | boolean) {
    setError(null);
    setForm(prev => ({ ...prev, [field]: value }));
  }

  function goNext() {
    setDirection(1);
    setStep(s => Math.min(s + 1, steps.length));
  }

  function goBack() {
    setDirection(-1);
    setStep(s => Math.max(s - 1, 1));
  }

  function isValidOptionalUrl(value: string) {
    if (!value.trim()) return true;
    try {
      const parsed = new URL(value.trim());
      return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname);
    } catch {
      return false;
    }
  }

  async function handleFinish() {
    setSaving(true);
    setError(null);
    let navigationStarted = false;
    try {
      if (!form.full_name.trim()) {
        throw new Error('Please enter your full name.');
      }

      const isEmployer = form.user_type === 'employer';
      if (isEmployer && !form.company_name.trim()) {
        throw new Error('Please enter your company name.');
      }
      const urlsToCheck = isEmployer
        ? [form.company_website]
        : [form.linkedin_url, form.website_url];
      if (urlsToCheck.some(value => !isValidOptionalUrl(value))) {
        throw new Error('Please enter valid website links beginning with http:// or https://.');
      }

      const seekerPayload = {
        headline: form.headline.trim(),
        bio: form.bio.trim(),
        location: form.location.trim(),
        interests: tagList(form.interests),
        skills: tagList(form.skills),
        target_roles: tagList(form.target_roles),
        experience_level: form.experience_level || null,
        resume_text: form.resume_text,
        linkedin_url: form.linkedin_url.trim(),
        website_url: form.website_url.trim(),
        is_discoverable: form.is_discoverable,
      };
      const employerPayload = {
        location: form.location.trim(),
        company_name: form.company_name.trim(),
        company_website: form.company_website.trim(),
        industry: form.industry.trim(),
        company_size: form.company_size || null,
        company_description: form.company_description.trim(),
      };
      const payload = {
        full_name: form.full_name.trim(),
        user_type: form.user_type,
        ...(isEmployer ? employerPayload : seekerPayload),
      };
      await apiClient('/api/auth/profile', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      navigationStarted = true;
      setRedirecting(true);
      router.replace('/dashboard');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Something went wrong. Please try again.';
      setError(message);
    } finally {
      if (!navigationStarted) setSaving(false);
    }
  }

  const tagList = (raw: string) =>
    raw.split(',').map(s => s.trim()).filter(Boolean);

  if (checkingOnboarding || redirecting) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Checking your account...
      </div>
    );
  }

  return (
    <div className="relative min-h-screen flex flex-col overflow-x-hidden selection:bg-brand-red/30">
      {mounted && <EtherealDust isLightMode={isLight} />}

      <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50">
        <OutsauceLogo className="h-10 w-auto" />
      </div>

      <main className="flex-1 flex flex-col items-center justify-center py-24 px-4">

        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex items-center gap-2 mb-8 relative z-10"
        >
          {steps.map((s, i) => {
            const Icon = s.icon;
            const isActive   = step === s.id;
            const isDone     = step > s.id;
            return (
              <div key={s.id} className="flex items-center gap-2">
                <div className={`flex items-center justify-center w-9 h-9 rounded-full border-2 transition-all duration-300 ${
                  isDone
                    ? 'bg-brand-red border-brand-red text-white'
                    : isActive
                    ? 'border-brand-red text-brand-red bg-brand-red/10'
                    : 'border-white/20 dark:border-white/10 text-text-muted'
                }`}>
                  {isDone ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                </div>
                <span className={`hidden sm:inline text-xs font-semibold transition-colors duration-300 ${
                  isActive ? 'text-brand-red' : isDone ? 'text-text-muted' : 'text-text-muted/50'
                }`}>
                  {s.label}
                </span>
                {i < steps.length - 1 && (
                  <div className={`w-8 h-px mx-1 transition-colors duration-500 ${
                    isDone ? 'bg-brand-red' : 'bg-white/10 dark:bg-white/10'
                  }`} />
                )}
              </div>
            );
          })}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-lg relative z-10"
        >
          <div className="relative overflow-hidden rounded-[32px] p-8 sm:p-10 bg-white/95 dark:bg-[#020617]/80 border-2 border-brand-red/40 dark:border-white/15 shadow-[0_12px_40px_rgba(0,0,0,0.12)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.5)] backdrop-blur-[24px]">
            <div className="absolute inset-0 rounded-[32px] pointer-events-none ring-1 ring-inset ring-white/10 dark:ring-white/5" />

            <div className="relative z-10 min-h-[340px] flex flex-col">
              <AnimatePresence mode="wait" custom={direction}>
                <motion.div
                  key={step}
                  custom={direction}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
                  className="flex-1 flex flex-col"
                >
                  {step === 1 && (
                    <div className="flex flex-col gap-5">
                      <div>
                        <h1 className="text-2xl font-extrabold text-foreground tracking-tight">
                          Welcome to Outsauce
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Let&apos;s set up your profile in just a few quick steps.
                        </p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="full_name">Your Full Name</Label>
                        <Input
                          id="full_name"
                          value={form.full_name}
                          onChange={e => update('full_name', e.target.value)}
                          placeholder="e.g. Ramsha Anwar"
                          className="h-11"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="user_type">I am a...</Label>
                        <Select value={form.user_type} onValueChange={v => v && update('user_type', v)}>
                          <SelectTrigger id="user_type" className="h-11">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="job_seeker">Job Seeker</SelectItem>
                            <SelectItem value="employer">Employer</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  )}

                  {step === 2 && (
                    <div className="flex flex-col gap-5">
                      <div>
                        <h2 className="text-2xl font-extrabold text-foreground tracking-tight">
                          {form.user_type === 'employer' ? 'Company Details' : 'About You'}
                        </h2>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {form.user_type === 'employer'
                            ? 'Tell us about your company so candidates can learn more.'
                            : 'A strong profile helps you stand out to employers and collaborators.'}
                        </p>
                      </div>
                      {form.user_type === 'employer' ? (
                        <>
                          <div className="space-y-2">
                            <Label htmlFor="company_name">Company Name</Label>
                            <Input id="company_name" value={form.company_name} onChange={e => update('company_name', e.target.value)} placeholder="e.g. OutSauce" className="h-11" />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="company_website">Company Website <span className="text-muted-foreground text-xs">(optional)</span></Label>
                            <Input id="company_website" type="url" value={form.company_website} onChange={e => update('company_website', e.target.value)} placeholder="https://example.com" className="h-11" />
                          </div>
                          <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                              <Label htmlFor="industry">Industry</Label>
                              <Input id="industry" value={form.industry} onChange={e => update('industry', e.target.value)} placeholder="e.g. Software" className="h-11" />
                            </div>
                            <div className="space-y-2">
                              <Label htmlFor="company_size">Company Size</Label>
                              <Select value={form.company_size} onValueChange={v => v && update('company_size', v)}>
                                <SelectTrigger id="company_size" className="h-11"><SelectValue placeholder="Select company size" /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="1-10">1–10 employees</SelectItem>
                                  <SelectItem value="11-50">11–50 employees</SelectItem>
                                  <SelectItem value="51-200">51–200 employees</SelectItem>
                                  <SelectItem value="201-500">201–500 employees</SelectItem>
                                  <SelectItem value="501+">501+ employees</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="location">Company Location</Label>
                            <Input id="location" value={form.location} onChange={e => update('location', e.target.value)} placeholder="e.g. Lahore, Pakistan" className="h-11" />
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="space-y-2">
                            <Label htmlFor="headline">Professional Headline</Label>
                            <Input id="headline" value={form.headline} onChange={e => update('headline', e.target.value)} placeholder="e.g. Full-Stack Developer | Open to Opportunities" className="h-11" />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="bio">Short Bio</Label>
                            <Textarea id="bio" value={form.bio} onChange={e => update('bio', e.target.value)} placeholder="Tell employers what you do and what you're looking for..." rows={3} />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="location">Location</Label>
                            <Input id="location" value={form.location} onChange={e => update('location', e.target.value)} placeholder="e.g. Lahore, Pakistan" className="h-11" />
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {step === 3 && (
                    <div className="flex flex-col gap-5">
                      <div>
                        <h2 className="text-2xl font-extrabold text-foreground tracking-tight">
                          {form.user_type === 'employer' ? 'Company Description' : 'Your Expertise'}
                        </h2>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {form.user_type === 'employer'
                            ? 'Introduce your company and the kind of team you are building.'
                            : 'Add your skills and target roles, separated with commas.'}
                        </p>
                      </div>
                      {form.user_type === 'employer' ? (
                        <div className="space-y-2">
                          <Label htmlFor="company_description">Company Description</Label>
                          <Textarea id="company_description" value={form.company_description} onChange={e => update('company_description', e.target.value)} placeholder="What does your company do? What makes it a great place to work?" rows={7} />
                        </div>
                      ) : (
                        <>
                          <div className="space-y-2">
                            <Label htmlFor="skills">Skills</Label>
                            <Input id="skills" value={form.skills} onChange={e => update('skills', e.target.value)} placeholder="e.g. React, TypeScript, Node.js, AWS" className="h-11" />
                            {tagList(form.skills).length > 0 && <div className="flex flex-wrap gap-2 pt-1">{tagList(form.skills).map(tag => <span key={tag} className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-brand-red/10 text-brand-red border border-brand-red/20">{tag}</span>)}</div>}
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="target_roles">Target Roles</Label>
                            <Input id="target_roles" value={form.target_roles} onChange={e => update('target_roles', e.target.value)} placeholder="e.g. Backend Developer, Data Analyst" className="h-11" />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="experience_level">Experience Level</Label>
                            <Select value={form.experience_level} onValueChange={v => v && update('experience_level', v)}>
                              <SelectTrigger id="experience_level" className="h-11"><SelectValue placeholder="Select experience level" /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="entry">Entry level</SelectItem>
                                <SelectItem value="mid">Mid level</SelectItem>
                                <SelectItem value="senior">Senior</SelectItem>
                                <SelectItem value="lead">Lead / Manager</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="interests">Interests <span className="text-muted-foreground text-xs">(optional)</span></Label>
                            <Input id="interests" value={form.interests} onChange={e => update('interests', e.target.value)} placeholder="e.g. Machine Learning, Open Source, Startups" className="h-11" />
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {step === 4 && (
                    <div className="flex flex-col gap-5">
                      <div>
                        <h2 className="text-2xl font-extrabold text-foreground tracking-tight">
                          {form.user_type === 'employer' ? 'Ready to get started?' : 'Almost there!'}
                        </h2>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {form.user_type === 'employer'
                            ? 'Your company profile is ready. You can update it any time from your profile settings.'
                            : 'Upload your resume and add your online presence.'}
                        </p>
                      </div>
                      {form.user_type === 'employer' ? (
                        <div className="rounded-2xl border border-brand-red/15 bg-brand-red/5 p-5 space-y-2">
                          <p className="font-semibold">{form.company_name || 'Your company'}</p>
                          {form.industry && <p className="text-sm text-muted-foreground">{form.industry}</p>}
                          <p className="text-sm text-muted-foreground">Company details are saved to your employer profile.</p>
                        </div>
                      ) : (
                        <>
                          <div className="space-y-2">
                            <Label>Resume upload <span className="text-muted-foreground text-xs">(optional)</span></Label>
                            <CvUpload onParsed={handleCvParsed} />
                            {form.resume_text && <p className="text-xs text-emerald-600">Parsed resume details will be saved with your profile.</p>}
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="linkedin_url">LinkedIn URL <span className="text-muted-foreground text-xs">(optional)</span></Label>
                            <Input id="linkedin_url" type="url" value={form.linkedin_url} onChange={e => update('linkedin_url', e.target.value)} placeholder="https://linkedin.com/in/yourname" className="h-11" />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="website_url">Website / Portfolio <span className="text-muted-foreground text-xs">(optional)</span></Label>
                            <Input id="website_url" type="url" value={form.website_url} onChange={e => update('website_url', e.target.value)} placeholder="https://your-portfolio.com" className="h-11" />
                          </div>
                          <div className="flex items-start gap-3 p-4 rounded-xl bg-brand-red/5 border border-brand-red/15">
                            <Checkbox id="discoverable" checked={form.is_discoverable} onCheckedChange={v => update('is_discoverable', v === true)} className="mt-0.5" />
                            <div>
                              <Label htmlFor="discoverable" className="font-semibold cursor-pointer">Make my profile discoverable</Label>
                              <p className="text-xs text-muted-foreground mt-0.5">Let employers find you. You can change this anytime in Settings.</p>
                            </div>
                          </div>
                        </>
                      )}
                      {error && (
                        <p className="text-sm text-red-500 text-center">{error}</p>
                      )}
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>

              <div className="flex items-center justify-between mt-8 pt-6 border-t border-black/[0.06] dark:border-white/[0.06]">
                <Button
                  variant="ghost"
                  onClick={goBack}
                  disabled={step === 1}
                  className="gap-1 text-muted-foreground hover:text-foreground"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Back
                </Button>

                <span className="text-xs text-muted-foreground font-medium">
                  Step {step} of {steps.length}
                </span>

                {step < steps.length ? (
                  <Button
                    onClick={goNext}
                    className="gap-1 bg-brand-red hover:bg-brand-red/90 text-white hover:scale-105 transition-all duration-200"
                  >
                    Continue
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button
                    onClick={handleFinish}
                    disabled={saving}
                    className="gap-2 bg-brand-red hover:bg-brand-red/90 text-white hover:scale-105 transition-all duration-200"
                  >
                    {saving ? 'Saving...' : (
                      <>
                        <Rocket className="h-4 w-4" />
                        Launch Dashboard
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </motion.div>

        <p className="mt-6 text-xs text-muted-foreground relative z-10">
          {form.user_type === 'employer'
            ? 'Company name and your name are required. You can update the rest later in Settings.'
            : 'All fields except your name are optional - you can always update them in Settings.'}
        </p>
      </main>
    </div>
  );
}
