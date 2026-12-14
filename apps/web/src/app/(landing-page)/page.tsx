"use client";

import { useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion, useScroll } from "framer-motion";
import { useTheme } from "next-themes";
import Link from "next/link";
import { EtherealDust } from "../../components/EtherealDust";
import { OutsauceLogo } from "../../components/OutsauceLogo";
import { Button } from "../../components/ui/button";
import {
  ArrowRight,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  FileText,
  Menu,
  Moon,
  Search,
  Sparkles,
  Sun,
  UserRoundSearch,
  UsersRound,
  X,
} from "lucide-react";

function useMounted() {
  return useSyncExternalStore(() => () => {}, () => true, () => false);
}

const features = [
  {
    title: "AI Job Matching",
    audience: "For Candidates",
    description:
      "See opportunities ranked against your skills and profile, so relevant roles are easier to spot.",
    icon: BriefcaseBusiness,
  },
  {
    title: "AI Candidate Search",
    audience: "For Employers",
    description:
      "Search discoverable candidate profiles by role and skills, with AI-assisted ranking to surface relevant matches.",
    icon: UserRoundSearch,
  },
  {
    title: "Smart CV Parsing",
    audience: "For Candidates",
    description:
      "Upload a PDF CV, review the extracted skills and experience, and use them to fill your profile.",
    icon: FileText,
  },
];

const faqs = [
  {
    question: "How does AI rank jobs?",
    answer:
      "Outsauce compares job details with the skills and experience in your profile, then sorts opportunities by relevance. Scores help you prioritize a search; they do not guarantee an interview or job offer.",
  },
  {
    question: "Is my CV parsed automatically?",
    answer:
      "When you upload a PDF CV, Outsauce extracts its text and uses AI to identify profile details. You can review and edit the extracted information before saving it to your profile.",
  },
  {
    question: "How do employers find me?",
    answer:
      "Employers can search candidate profiles that are marked discoverable. You can manage your profile visibility in your settings.",
  },
  {
    question: "Can employers use Outsauce to contact candidates?",
    answer:
      "Employers can review discoverable profiles and use the contact details or links a candidate has chosen to share. Employers must use that information responsibly and avoid spam.",
  },
  {
    question: "Is Outsauce free to use?",
    answer:
      "Outsauce is currently available at no cost. There are no paid plans or subscription checkout in the current product.",
  },
];

function FeatureCard({
  title,
  audience,
  description,
  icon: Icon,
}: (typeof features)[number]) {
  return (
    <motion.article
      whileHover={{ y: -5 }}
      className="group rounded-3xl border border-black/[0.08] bg-white/80 p-7 shadow-[0_8px_35px_rgba(15,23,42,0.06)] backdrop-blur-xl transition dark:border-white/[0.1] dark:bg-white/[0.04]"
    >
      <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-red/10 text-brand-red ring-1 ring-brand-red/20 transition group-hover:scale-110">
        <Icon className="h-6 w-6" />
      </div>
      <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-brand-red">{audience}</p>
      <h3 className="mb-3 text-xl font-bold text-text-main">{title}</h3>
      <p className="leading-relaxed text-text-muted">{description}</p>
    </motion.article>
  );
}

function ProcessStep({ number, title, description }: { number: string; title: string; description: string }) {
  return (
    <li className="flex gap-4">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-red text-sm font-bold text-white shadow-[0_0_18px_rgba(196,30,30,0.25)]">{number}</span>
      <div>
        <h3 className="font-semibold text-text-main">{title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-text-muted">{description}</p>
      </div>
    </li>
  );
}

export default function LandingPage() {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  const { scrollYProgress } = useScroll();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isLight = theme === "light";

  return (
    <div className="relative min-h-screen overflow-x-hidden selection:bg-brand-red/30 selection:text-text-main">
      <motion.div className="fixed left-0 right-0 top-0 z-[100] h-0.5 origin-left bg-brand-red shadow-[0_0_10px_rgba(196,30,30,0.7)]" style={{ scaleX: scrollYProgress }} />
      {mounted && <EtherealDust isLightMode={isLight} />}

      <motion.nav
        initial={{ y: -30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="fixed left-1/2 top-5 z-50 flex w-[92%] max-w-5xl -translate-x-1/2 items-center justify-between rounded-full border border-black/[0.08] bg-white/75 px-4 py-2 shadow-lg shadow-black/[0.03] backdrop-blur-2xl dark:border-white/[0.08] dark:bg-[#020617]/75"
      >
        <Link href="/" aria-label="Outsauce home"><OutsauceLogo className="h-7" /></Link>
        <div className="hidden items-center gap-6 text-sm font-medium text-text-muted md:flex">
          <Link className="transition hover:text-brand-red" href="#features">Features</Link>
          <Link className="transition hover:text-brand-red" href="#how-it-works">How it works</Link>
          <Link className="transition hover:text-brand-red" href="#faq">FAQ</Link>
          <Link className="transition hover:text-brand-red" href="/learn-more">Learn more</Link>
          <Link className="transition hover:text-brand-red" href="/about">About</Link>
        </div>
        <div className="flex items-center gap-2">
          {mounted && (
            <button onClick={() => setTheme(isLight ? "dark" : "light")} aria-label="Toggle theme" className="rounded-full p-2 text-text-muted transition hover:bg-black/5 hover:text-text-main dark:hover:bg-white/10">
              {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
          )}
          <Link href="/login" className="hidden px-2 text-sm font-medium text-text-main hover:text-brand-red sm:block">Log in</Link>
          <Link href="/signup" className="hidden sm:block"><Button className="h-9 rounded-full bg-brand-red px-5 font-semibold text-white hover:bg-brand-red/90">Get started</Button></Link>
          <button onClick={() => setMobileOpen(true)} aria-label="Open navigation" className="rounded-full p-2 text-text-main md:hidden"><Menu className="h-5 w-5" /></button>
        </div>
      </motion.nav>

      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.button aria-label="Close navigation" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileOpen(false)} className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm md:hidden" />
            <motion.aside initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", damping: 26, stiffness: 220 }} className="fixed inset-y-0 right-0 z-[101] flex w-[min(88vw,340px)] flex-col border-l border-black/10 bg-background p-6 shadow-2xl dark:border-white/10 md:hidden">
              <div className="mb-8 flex items-center justify-between"><OutsauceLogo className="h-7" /><button onClick={() => setMobileOpen(false)} aria-label="Close navigation" className="rounded-full p-2 text-text-muted hover:bg-black/5 dark:hover:bg-white/10"><X className="h-5 w-5" /></button></div>
              <div className="flex flex-1 flex-col gap-6">
                <Link onClick={() => setMobileOpen(false)} href="#features" className="text-lg font-semibold text-text-main">Features</Link>
                <Link onClick={() => setMobileOpen(false)} href="#how-it-works" className="text-lg font-semibold text-text-main">How it works</Link>
                <Link onClick={() => setMobileOpen(false)} href="#faq" className="text-lg font-semibold text-text-main">FAQ</Link>
                <Link onClick={() => setMobileOpen(false)} href="/learn-more" className="text-lg font-semibold text-text-main">Learn more</Link>
                <Link onClick={() => setMobileOpen(false)} href="/about" className="text-lg font-semibold text-text-main">About</Link>
              </div>
              <div className="grid gap-3"><Link href="/login"><Button variant="outline" className="w-full rounded-full">Log in</Button></Link><Link href="/signup"><Button className="w-full rounded-full bg-brand-red text-white hover:bg-brand-red/90">Create an account</Button></Link></div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <main className="relative z-10 mx-auto max-w-7xl px-6 pb-20 pt-32 sm:px-10">
        <section className="mx-auto flex max-w-5xl flex-col items-center py-16 text-center sm:py-24">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-brand-red/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-brand-red ring-1 ring-brand-red/20"><Sparkles className="h-4 w-4" />A two-sided AI marketplace</div>
          <h1 className="text-4xl font-extrabold leading-[1.08] tracking-[-0.04em] text-text-main sm:text-6xl lg:text-7xl">
            Better matches.<br /><span className="bg-gradient-to-r from-brand-red to-[#FF6464] bg-clip-text text-transparent">Both sides of work.</span>
          </h1>
          <p className="mt-7 max-w-3xl text-lg font-medium leading-relaxed text-text-muted sm:text-xl">
            A job marketplace for people looking for their next role and employers building their teams. Find opportunities, publish openings, and make searches more focused.
          </p>
          <div className="mt-10 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
            <Link href="/signup"><Button size="lg" className="h-12 w-full rounded-full bg-brand-red px-8 font-semibold text-white shadow-[0_0_24px_rgba(196,30,30,0.25)] hover:bg-brand-red/90 sm:w-auto">Find your match <ArrowRight className="ml-2 h-4 w-4" /></Button></Link>
            <Link href="/learn-more"><Button size="lg" variant="outline" className="h-12 w-full rounded-full px-8 font-semibold sm:w-auto">See how it works</Button></Link>
          </div>
          <div className="mt-12 flex flex-wrap items-center justify-center gap-x-7 gap-y-3 text-sm font-medium text-text-muted">
            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-brand-red" />AI-ranked opportunities</span>
            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-brand-red" />CV profile parsing</span>
            <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-brand-red" />Candidate search</span>
          </div>
        </section>

        <section id="features" className="scroll-mt-28 py-16 sm:py-20">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-brand-red">One marketplace, two perspectives</p>
            <h2 className="text-3xl font-extrabold tracking-tight text-text-main sm:text-4xl">The right tools for each side</h2>
            <p className="mt-4 text-lg text-text-muted">Focused features help candidates and employers meet with less guesswork.</p>
          </div>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{features.map((feature) => <FeatureCard key={feature.title} {...feature} />)}</div>
        </section>

        <section id="how-it-works" className="scroll-mt-28 py-16 sm:py-20">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-brand-red">How it works</p>
            <h2 className="text-3xl font-extrabold tracking-tight text-text-main sm:text-4xl">A clearer path to a great fit</h2>
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <article className="rounded-3xl border border-black/[0.08] bg-white/75 p-7 shadow-sm backdrop-blur-xl dark:border-white/[0.1] dark:bg-white/[0.04] sm:p-9">
              <div className="mb-7 flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-red/10 text-brand-red"><UsersRound className="h-5 w-5" /></span><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-red">For candidates</p><h3 className="text-xl font-bold text-text-main">Move toward your next role</h3></div></div>
              <ol className="space-y-6"><ProcessStep number="01" title="Upload your CV" description="Let AI extract your skills and experience; review your profile before saving." /><ProcessStep number="02" title="Explore ranked jobs" description="Browse opportunities ordered by how well they match your profile." /><ProcessStep number="03" title="Save and apply" description="Keep interesting roles in your saved jobs and follow the employer’s application instructions." /></ol>
            </article>
            <article className="rounded-3xl border border-black/[0.08] bg-white/75 p-7 shadow-sm backdrop-blur-xl dark:border-white/[0.1] dark:bg-white/[0.04] sm:p-9">
              <div className="mb-7 flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-red/10 text-brand-red"><Search className="h-5 w-5" /></span><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-red">For employers</p><h3 className="text-xl font-bold text-text-main">Find people who fit</h3></div></div>
              <ol className="space-y-6"><ProcessStep number="01" title="Post a job" description="Share the role, required skills, and details candidates need." /><ProcessStep number="02" title="Search and rank candidates" description="Use keywords and AI-assisted relevance ranking to review discoverable profiles." /><ProcessStep number="03" title="Connect directly" description="Review candidate information and reach out using the contact details they choose to share." /></ol>
            </article>
          </div>
        </section>

        <section className="py-16">
          <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-brand-navy via-[#101b32] to-black px-7 py-14 text-center shadow-2xl sm:px-12">
            <div className="absolute -right-16 -top-24 h-64 w-64 rounded-full bg-brand-red/20 blur-3xl" />
            <p className="relative text-sm font-bold uppercase tracking-[0.18em] text-red-300">A more direct way to meet</p>
            <h2 className="relative mx-auto mt-4 max-w-3xl text-3xl font-extrabold text-white sm:text-4xl">Build your profile. Find your next connection.</h2>
            <p className="relative mx-auto mt-4 max-w-2xl text-slate-300">Join as a candidate or employer and make every search more focused.</p>
            <Link className="relative mt-8 inline-block" href="/signup"><Button size="lg" className="h-12 rounded-full bg-brand-red px-8 font-semibold text-white hover:bg-brand-red/90">Get started <ArrowRight className="ml-2 h-4 w-4" /></Button></Link>
          </div>
        </section>

        <section id="faq" className="mx-auto max-w-3xl scroll-mt-28 py-16 sm:py-20">
          <div className="mb-8 text-center"><p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-brand-red">FAQ</p><h2 className="text-3xl font-extrabold tracking-tight text-text-main sm:text-4xl">Good to know</h2></div>
          <div className="divide-y divide-black/10 rounded-3xl border border-black/[0.08] bg-white/70 px-6 dark:divide-white/10 dark:border-white/[0.1] dark:bg-white/[0.03] sm:px-8">
            {faqs.map((faq) => <details key={faq.question} className="group py-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-base font-semibold text-text-main marker:hidden">{faq.question}<ChevronDown className="h-5 w-5 shrink-0 text-text-muted transition group-open:rotate-180" /></summary><p className="pt-4 leading-relaxed text-text-muted">{faq.answer}</p></details>)}
          </div>
        </section>
      </main>

      <footer className="relative z-10 mt-auto border-t border-black/[0.08] bg-white/50 backdrop-blur-xl dark:border-white/[0.08] dark:bg-brand-navy/50">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-6 py-9 sm:flex-row sm:px-10">
          <OutsauceLogo className="h-7" />
          <nav aria-label="Legal and product links" className="flex flex-wrap justify-center gap-6 text-sm font-medium text-text-muted"><Link className="hover:text-text-main" href="/learn-more">Learn more</Link><Link className="hover:text-text-main" href="/about">About</Link><Link className="hover:text-text-main" href="/privacy">Privacy</Link><Link className="hover:text-text-main" href="/terms">Terms</Link></nav>
          <p className="text-sm text-text-muted">© {new Date().getFullYear()} Outsauce. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
