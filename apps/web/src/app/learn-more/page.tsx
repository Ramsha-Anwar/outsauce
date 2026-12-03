"use client";

import { useSyncExternalStore } from "react";
import { motion } from "framer-motion";
import { useTheme } from "next-themes";
import Link from "next/link";
import { EtherealDust } from "../../components/EtherealDust";
import { OutsauceLogo } from "../../components/OutsauceLogo";
import { Button } from "../../components/ui/button";
import { ArrowLeft, ArrowRight, BriefcaseBusiness, FileText, Search, Sparkles, UsersRound } from "lucide-react";

function useMounted() {
  return useSyncExternalStore(() => () => {}, () => true, () => false);
}

const sections = [
  { id: "opportunity-gap", label: "The Opportunity Gap" },
  { id: "ai-advantage", label: "The AI Advantage" },
  { id: "two-sided-efficiency", label: "Two-Sided Efficiency" },
];

export default function LearnMorePage() {
  const { theme } = useTheme();
  const mounted = useMounted();

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden font-sans selection:bg-brand-red/30 selection:text-text-main">
      {mounted && <EtherealDust isLightMode={theme === "light"} />}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 pb-6 pt-8 sm:px-10">
        <Link href="/" aria-label="Outsauce home"><OutsauceLogo className="h-8" /></Link>
        <Link href="/"><Button variant="outline" className="gap-2 rounded-full border-black/10 bg-white/50 text-text-main hover:bg-white dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10"><ArrowLeft className="h-4 w-4" /> Home</Button></Link>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-6 pb-20 sm:px-10">
        <section className="mx-auto max-w-4xl py-16 text-center sm:py-24">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-red/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-brand-red ring-1 ring-brand-red/20"><Sparkles className="h-4 w-4" />The Outsauce marketplace</span>
            <h1 className="mt-7 text-4xl font-extrabold leading-tight tracking-tight text-text-main sm:text-6xl">A better way to bring <span className="text-brand-red">people and work together.</span></h1>
            <p className="mx-auto mt-6 max-w-3xl text-lg leading-relaxed text-text-muted sm:text-xl">Outsauce helps candidates discover relevant roles and helps employers find people with the skills they need—through one focused, two-sided marketplace.</p>
          </motion.div>
        </section>

        <nav aria-label="Page sections" className="sticky top-4 z-20 mx-auto mb-16 flex max-w-4xl flex-wrap justify-center gap-2 rounded-2xl border border-black/[0.08] bg-white/80 p-2 shadow-lg shadow-black/[0.03] backdrop-blur-xl dark:border-white/[0.1] dark:bg-[#020617]/80">
          {sections.map((section) => <a key={section.id} href={`#${section.id}`} className="rounded-xl px-4 py-2 text-sm font-semibold text-text-muted transition hover:bg-brand-red/10 hover:text-brand-red">{section.label}</a>)}
        </nav>

        <article className="mx-auto max-w-4xl">
          <section id="opportunity-gap" className="mb-16 scroll-mt-28 rounded-[2rem] border border-black/[0.08] bg-white/75 p-7 shadow-sm backdrop-blur-xl dark:border-white/[0.1] dark:bg-white/[0.04] sm:p-10">
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-red/10 text-brand-red"><UsersRound className="h-6 w-6" /></div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-brand-red">01 · The Opportunity Gap</p>
            <h2 className="text-3xl font-extrabold tracking-tight text-text-main">Finding the right fit is hard on both sides.</h2>
            <p className="mt-5 text-lg leading-relaxed text-text-muted">Candidates face crowded listings and spend time sorting roles that do not fit their skills. Employers face the opposite problem: it can be difficult to find the right people in a large pool of profiles.</p>
            <p className="mt-4 text-lg leading-relaxed text-text-muted">Outsauce brings job discovery and candidate search together. Candidates can keep a profile, upload a CV, explore ranked opportunities, and save roles. Employers can publish jobs and search profiles that candidates have made discoverable.</p>
          </section>

          <section id="ai-advantage" className="mb-16 scroll-mt-28 rounded-[2rem] border border-black/[0.08] bg-white/75 p-7 shadow-sm backdrop-blur-xl dark:border-white/[0.1] dark:bg-white/[0.04] sm:p-10">
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-red/10 text-brand-red"><Sparkles className="h-6 w-6" /></div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-brand-red">02 · The AI Advantage</p>
            <h2 className="text-3xl font-extrabold tracking-tight text-text-main">Useful signals, clearer searches.</h2>
            <p className="mt-5 text-lg leading-relaxed text-text-muted">For candidates, job ranking compares profile skills and experience with job details to help order relevant opportunities. For employers, keyword search narrows discoverable profiles and AI-assisted ranking helps prioritize likely matches. Ranking is a guide, not a hiring decision.</p>
            <div className="my-8 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-black/[0.06] bg-black/[0.02] p-5 dark:border-white/[0.08] dark:bg-white/[0.03]"><BriefcaseBusiness className="mb-3 h-5 w-5 text-brand-red" /><h3 className="font-bold text-text-main">Job matching</h3><p className="mt-2 text-sm leading-relaxed text-text-muted">Skills and experience are compared with opportunity details to estimate relevance.</p></div>
              <div className="rounded-2xl border border-black/[0.06] bg-black/[0.02] p-5 dark:border-white/[0.08] dark:bg-white/[0.03]"><FileText className="mb-3 h-5 w-5 text-brand-red" /><h3 className="font-bold text-text-main">CV parsing</h3><p className="mt-2 text-sm leading-relaxed text-text-muted">A CV upload is converted to text and parsed into editable profile fields.</p></div>
            </div>
            <p className="text-base leading-relaxed text-text-muted">AI requests may be routed to configured providers such as Groq, Gemini, or OpenRouter. The available model and provider terms depend on the deployment configuration; provider pricing and data practices can vary.</p>
          </section>

          <section id="two-sided-efficiency" className="mb-16 scroll-mt-28 rounded-[2rem] border border-black/[0.08] bg-white/75 p-7 shadow-sm backdrop-blur-xl dark:border-white/[0.1] dark:bg-white/[0.04] sm:p-10">
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-red/10 text-brand-red"><Search className="h-6 w-6" /></div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-brand-red">03 · Two-Sided Efficiency</p>
            <h2 className="text-3xl font-extrabold tracking-tight text-text-main">One marketplace. Two clear journeys.</h2>
            <div className="mt-7 grid gap-6 sm:grid-cols-2">
              <div><h3 className="text-lg font-bold text-text-main">Candidates</h3><p className="mt-2 leading-relaxed text-text-muted">Build a profile, upload and review a CV, explore AI-ranked jobs, and save roles for later. Profile visibility is under your control.</p></div>
              <div><h3 className="text-lg font-bold text-text-main">Employers</h3><p className="mt-2 leading-relaxed text-text-muted">Post a job, search candidate profiles by keywords, and review AI-assisted match rankings before making your own decisions.</p></div>
            </div>
          </section>
        </article>

        <section className="mx-auto max-w-4xl rounded-[2rem] bg-gradient-to-br from-brand-navy to-black px-7 py-12 text-center shadow-2xl sm:px-12">
          <h2 className="text-3xl font-extrabold text-white sm:text-4xl">Make your next match count.</h2>
          <p className="mx-auto mt-4 max-w-xl text-slate-300">Join as a candidate or employer and explore a more focused hiring marketplace.</p>
          <Link href="/signup" className="mt-7 inline-block"><Button size="lg" className="rounded-full bg-brand-red px-8 text-white hover:bg-brand-red/90">Create your account <ArrowRight className="ml-2 h-4 w-4" /></Button></Link>
        </section>
      </main>

      <footer className="relative z-10 mt-auto border-t border-black/[0.08] bg-white/50 backdrop-blur-xl dark:border-white/[0.08] dark:bg-brand-navy/50">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-5 px-6 py-8 sm:flex-row sm:px-10"><OutsauceLogo className="h-7" /><nav className="flex gap-6 text-sm font-medium text-text-muted"><Link href="/privacy" className="hover:text-text-main">Privacy</Link><Link href="/terms" className="hover:text-text-main">Terms</Link></nav><p className="text-sm text-text-muted">© {new Date().getFullYear()} Outsauce. All rights reserved.</p></div>
      </footer>
    </div>
  );
}
