"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, BriefcaseBusiness, Search, UsersRound } from "lucide-react";
import { EtherealDust } from "../../components/EtherealDust";
import { OutsauceLogo } from "../../components/OutsauceLogo";
import { Button } from "../../components/ui/button";
import { useTheme } from "next-themes";

function useMounted() {
  return useSyncExternalStore(() => () => {}, () => true, () => false);
}

export default function AboutPage() {
  const { theme } = useTheme();
  const mounted = useMounted();

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden selection:bg-brand-red/30 selection:text-text-main">
      {mounted && <EtherealDust isLightMode={theme === "light"} />}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-8 sm:px-10">
        <Link href="/" aria-label="Outsauce home"><OutsauceLogo className="h-8" /></Link>
        <Link href="/"><Button variant="outline" className="gap-2 rounded-full"><ArrowLeft className="h-4 w-4" /> Home</Button></Link>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-5xl flex-1 px-6 pb-20 sm:px-10">
        <section className="mx-auto max-w-3xl py-16 text-center sm:py-24">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-brand-red">About Outsauce</p>
            <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight text-text-main sm:text-6xl">Better ways to find the right next step.</h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-text-muted">Outsauce is a two-sided job marketplace built to make job discovery and hiring easier to navigate. It gives candidates and employers practical tools to find one another and start a conversation.</p>
          </motion.div>
        </section>

        <section className="grid gap-5 md:grid-cols-3" aria-label="What Outsauce does">
          <article className="rounded-3xl border border-black/[0.08] bg-white/75 p-7 shadow-sm backdrop-blur-xl dark:border-white/[0.1] dark:bg-white/[0.04]">
            <BriefcaseBusiness className="mb-5 h-6 w-6 text-brand-red" />
            <h2 className="text-xl font-bold text-text-main">For job seekers</h2>
            <p className="mt-3 leading-relaxed text-text-muted">Build a profile, review details parsed from a PDF CV, browse ranked opportunities, and save roles to revisit.</p>
          </article>
          <article className="rounded-3xl border border-black/[0.08] bg-white/75 p-7 shadow-sm backdrop-blur-xl dark:border-white/[0.1] dark:bg-white/[0.04]">
            <Search className="mb-5 h-6 w-6 text-brand-red" />
            <h2 className="text-xl font-bold text-text-main">For employers</h2>
            <p className="mt-3 leading-relaxed text-text-muted">Create a company profile, post openings, search discoverable candidates, and keep promising profiles in shortlists.</p>
          </article>
          <article className="rounded-3xl border border-black/[0.08] bg-white/75 p-7 shadow-sm backdrop-blur-xl dark:border-white/[0.1] dark:bg-white/[0.04]">
            <UsersRound className="mb-5 h-6 w-6 text-brand-red" />
            <h2 className="text-xl font-bold text-text-main">People stay in control</h2>
            <p className="mt-3 leading-relaxed text-text-muted">Match scores are guidance for discovery. Candidates decide whether their profiles are discoverable, and employers make their own hiring decisions.</p>
          </article>
        </section>

        <section className="mx-auto mt-16 max-w-3xl rounded-[2rem] bg-gradient-to-br from-brand-navy to-black px-7 py-12 text-center shadow-2xl sm:px-12">
          <h2 className="text-3xl font-extrabold text-white sm:text-4xl">Explore the marketplace</h2>
          <p className="mx-auto mt-4 max-w-xl text-slate-300">Create a candidate or employer account to see the tools that fit your search.</p>
          <Link href="/signup" className="mt-7 inline-block"><Button size="lg" className="rounded-full bg-brand-red px-8 text-white hover:bg-brand-red/90">Get started <ArrowRight className="ml-2 h-4 w-4" /></Button></Link>
        </section>
      </main>

      <footer className="relative z-10 mt-auto border-t border-black/[0.08] bg-white/50 backdrop-blur-xl dark:border-white/[0.08] dark:bg-brand-navy/50">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-5 px-6 py-8 sm:flex-row sm:px-10"><OutsauceLogo className="h-7" /><nav aria-label="Product links" className="flex gap-6 text-sm font-medium text-text-muted"><Link href="/learn-more" className="hover:text-text-main">How it works</Link><Link href="/privacy" className="hover:text-text-main">Privacy</Link><Link href="/terms" className="hover:text-text-main">Terms</Link></nav><p className="text-sm text-text-muted">© {new Date().getFullYear()} Outsauce. All rights reserved.</p></div>
      </footer>
    </div>
  );
}
