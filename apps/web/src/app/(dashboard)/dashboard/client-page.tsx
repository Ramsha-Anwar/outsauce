"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { BentoCard } from "@/components/ui/bento-card";
import { Briefcase, Bell, UserRound, CheckCircle2, ArrowRight, FileUp } from "lucide-react";
import Link from "next/link";
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CvUpload } from '@/components/cv/cv-upload';
import { ProfileAutoFill } from '@/components/profile/profile-auto-fill';
import type { ParsedCvData } from '@/components/cv/cv-types';

export interface DashboardData {
  userName?: string;
  userType?: string;
  profileComplete: boolean;
}
export function DashboardClient({ data }: { data: DashboardData }) {
  const [cvDialogOpen, setCvDialogOpen] = useState(false);
  const [parsedCvData, setParsedCvData] = useState<ParsedCvData | null>(null);
  const router = useRouter();

  return (
    <div className="space-y-8 pb-8">
      <div className="flex flex-col gap-4 rounded-2xl border border-brand-red/15 bg-brand-red/[0.04] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-brand-red/10 p-2.5 text-brand-red"><FileUp className="h-5 w-5" /></div>
          <div><h2 className="font-semibold text-text-main">Build your profile from your CV</h2><p className="mt-1 text-sm text-text-muted">Upload a PDF and review the extracted skills and experience.</p></div>
        </div>
        <Button onClick={() => { setParsedCvData(null); setCvDialogOpen(true); }}><FileUp className="mr-2 h-4 w-4"/>Upload CV</Button>
      </div>
      <Dialog open={cvDialogOpen} onOpenChange={(open) => { setCvDialogOpen(open); if (!open) setParsedCvData(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader><DialogTitle>{parsedCvData ? 'Review your profile' : 'Upload your CV'}</DialogTitle><DialogDescription>{parsedCvData ? 'Check and edit your extracted details before saving.' : 'Choose a PDF up to 5 MB. You can review all extracted details before saving.'}</DialogDescription></DialogHeader>
          {parsedCvData ? <ProfileAutoFill data={parsedCvData} onSkip={() => { setCvDialogOpen(false); setParsedCvData(null); }} onSaved={() => { setCvDialogOpen(false); setParsedCvData(null); router.refresh(); }} /> : <CvUpload onParsed={setParsedCvData} />}
        </DialogContent>
      </Dialog>
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        <h1 className="text-3xl font-extrabold tracking-tight text-text-main sm:text-4xl">
          Welcome back{data.userName ? `, ${data.userName}` : ''}
        </h1>
        <p className="mt-2 text-base text-text-muted">
          Here is what&apos;s happening with your account today.
        </p>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <BentoCard delay={0.5} className="h-full">
            <h2 className="text-xl font-bold mb-6 text-text-main">
              {data.userType === 'employer' ? 'For Your Hiring Team' : 'Getting Started'}
            </h2>
            <div className="space-y-6">
              <Step
                number={1}
                title="Set up your profile"
                description="Add your details so your marketplace profile is ready."
                isCompleted={data.profileComplete}
                href="/settings/profile"
              />
              {data.userType === 'employer' ? (
                <>
                  <Step number={2} title="Post a job" description="Share an opening with candidates." href="/employer/post-job" />
                  <Step number={3} title="Search candidates" description="Find people who fit your role." href="/employer/dashboard" />
                  <Step number={4} title="Manage job posts" description="Review and update your listings." href="/employer/my-jobs" />
                </>
              ) : (
                <>
                  <Step number={2} title="Find your next role" description="Browse opportunities from employers." href="/opportunities" />
                  <Step number={3} title="Save jobs" description="Keep promising opportunities close at hand." href="/dashboard/saved" />
                  <Step number={4} title="Stay up to date" description="Check messages and activity in your notifications." href="/notifications" />
                </>
              )}
            </div>
          </BentoCard>
        </div>

        <div className="lg:col-span-1">
          <BentoCard delay={0.6} className="h-full relative overflow-hidden group/actions">
            <div className="absolute -top-24 -right-24 w-48 h-48 bg-brand-red/20 dark:bg-brand-red/30 rounded-full blur-3xl opacity-50 group-hover/actions:opacity-100 transition-opacity duration-700" />
            <h2 className="text-xl font-bold mb-4 text-text-main relative z-10">Quick Actions</h2>
            <div className="flex flex-col gap-3 relative z-10">
              {data.userType === 'employer' ? (
                <>
                  <ActionButton label="Employer Dashboard" icon={<Briefcase className="h-4 w-4" />} href="/employer/dashboard" />
                  <ActionButton label="My Job Posts" icon={<Briefcase className="h-4 w-4" />} href="/employer/my-jobs" />
                  <ActionButton label="Search Candidates" icon={<UserRound className="h-4 w-4" />} href="/employer/dashboard" />
                </>
              ) : (
                <>
                  <ActionButton label="Find Jobs" icon={<Briefcase className="h-4 w-4" />} href="/opportunities" />
                  <ActionButton label="Saved Jobs" icon={<Briefcase className="h-4 w-4" />} href="/dashboard/saved" />
                  <ActionButton label="Notifications" icon={<Bell className="h-4 w-4" />} href="/notifications" />
                </>
              )}
            </div>
          </BentoCard>
        </div>
      </div>
    </div>
  );
}

type StepProps = {
  number: number;
  title: string;
  description: string;
  isCompleted?: boolean;
  href?: string;
};

function Step({ number, title, description, isCompleted = false, href }: StepProps) {
  const content = (
    <div className={`group flex items-start gap-4 ${href ? 'cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 p-3 -m-3 rounded-xl transition-colors' : ''}`}>
      <div className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border transition-all duration-300 shadow-sm ${
        isCompleted
          ? 'border-brand-red bg-brand-red text-white shadow-[0_0_15px_rgba(196,30,30,0.3)]'
          : 'border-black/10 dark:border-white/10 bg-white dark:bg-black/40 text-text-muted group-hover:border-brand-red/50 group-hover:text-brand-red group-hover:shadow-[0_0_10px_rgba(196,30,30,0.2)]'
      }`}>
        {isCompleted ? <CheckCircle2 className="h-4 w-4" /> : <span className="text-sm font-medium">{number}</span>}
      </div>
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <p className={`text-base font-semibold transition-colors ${isCompleted ? 'text-text-muted line-through' : href ? 'group-hover:text-brand-red' : 'text-text-main'}`}>{title}</p>
          {href && !isCompleted && <ArrowRight className="h-4 w-4 text-brand-red opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300" />}
        </div>
        <p className="text-sm text-text-muted mt-1">{description}</p>
      </div>
    </div>
  );

  if (href) {
    return <Link href={href}>{content}</Link>;
  }

  return content;
}

type ActionButtonProps = {
  label: string;
  icon: React.ReactNode;
  href?: string;
};

function ActionButton({ label, icon, href }: ActionButtonProps) {
  const content = (
    <button className="flex items-center gap-3 w-full p-3.5 rounded-xl bg-white/40 dark:bg-white/[0.02] hover:bg-white/80 dark:hover:bg-white/[0.06] border border-white/50 dark:border-white/5 hover:border-brand-red/30 dark:hover:border-brand-red/40 shadow-sm transition-all duration-300 text-left group">
      <div className="p-2 rounded-lg bg-black/[0.03] dark:bg-white/5 text-text-muted group-hover:bg-brand-red group-hover:text-white group-hover:shadow-[0_0_15px_rgba(196,30,30,0.4)] transition-all duration-300">
        {icon}
      </div>
      <span className="font-semibold text-sm text-text-main group-hover:text-brand-red transition-colors">{label}</span>
    </button>
  );

  if (href) {
    return <Link href={href} className="block w-full">{content}</Link>;
  }
  return content;
}
