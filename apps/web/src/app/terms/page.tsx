"use client";

import { useSyncExternalStore } from "react";
import { motion } from "framer-motion";
import { useTheme } from "next-themes";
import Link from "next/link";
import { EtherealDust } from "../../components/EtherealDust";
import { OutsauceLogo } from "../../components/OutsauceLogo";
import { Button } from "../../components/ui/button";
import { ArrowLeft } from "lucide-react";

function useMounted() {
  return useSyncExternalStore(() => () => {}, () => true, () => false);
}

const headingClass = "mb-4 mt-10 text-2xl font-bold text-text-main first:mt-0";
const paragraphClass = "mb-5 leading-relaxed text-text-muted";
const itemClass = "leading-relaxed text-text-muted";

export default function TermsPage() {
  const { theme } = useTheme();
  const mounted = useMounted();

  return (
    <div className="relative flex min-h-screen flex-col font-sans selection:bg-brand-red/30 selection:text-text-main">
      {mounted && <EtherealDust isLightMode={theme === "light"} />}
      <header className="relative z-10 mx-auto w-full max-w-4xl px-6 pb-10 pt-12">
        <Link href="/"><Button variant="outline" className="gap-2 rounded-full border-black/10 bg-white/50 text-text-main hover:bg-white dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10"><ArrowLeft className="h-4 w-4" /> Back to home</Button></Link>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }} className="mt-12">
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-brand-red">Using the marketplace</p>
          <h1 className="text-4xl font-extrabold tracking-tight text-text-main sm:text-5xl">Terms of Service</h1>
          <p className="mt-4 text-text-muted">Last updated: December 3, 2026</p>
        </motion.div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-4xl flex-1 px-6 pb-20">
        <motion.article initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.08 }} className="rounded-[2rem] border border-black/[0.08] bg-white/85 p-7 shadow-xl shadow-black/[0.04] backdrop-blur-xl dark:border-white/[0.08] dark:bg-white/[0.035] sm:p-10">
          <p className={paragraphClass}>These Terms apply when you access or use Outsauce. By using the service, you agree to them. If you do not agree, do not use the platform.</p>

          <h2 className={headingClass}>1. The Outsauce service</h2>
          <p className={paragraphClass}>Outsauce provides a marketplace for candidates to discover job opportunities and for employers to post roles and search candidate profiles. Features may include job ranking, candidate matching, CV parsing, saved jobs, and notifications.</p>

          <h2 className={headingClass}>2. Accounts and profile information</h2>
          <ul className="mb-6 list-disc space-y-2 pl-6">
            <li className={itemClass}>Provide information that is accurate and keep your account credentials secure.</li>
            <li className={itemClass}>Only upload a CV or other material that you have the right to share.</li>
            <li className={itemClass}>Candidates control whether their profile is discoverable to employers and are responsible for the information they choose to publish.</li>
            <li className={itemClass}>Employers are responsible for job descriptions, application instructions, and their communications with candidates.</li>
          </ul>

          <h2 className={headingClass}>3. Acceptable use</h2>
          <p className={paragraphClass}>You may use Outsauce only for legitimate job search, hiring, and related professional activity. You must not:</p>
          <ul className="mb-6 list-disc space-y-2 pl-6">
            <li className={itemClass}>Scrape, harvest, bulk-copy, or redistribute candidate information or job content without authorization.</li>
            <li className={itemClass}>Use candidate data to send spam, unsolicited bulk messages, or unrelated marketing.</li>
            <li className={itemClass}>Misrepresent a job, employer, candidate, or hiring process, or use the service unlawfully.</li>
            <li className={itemClass}>Attempt to access accounts or information that you are not authorized to access, or interfere with platform security.</li>
          </ul>
          <p className={paragraphClass}>We may restrict or suspend accounts that violate these Terms or put users or the service at risk.</p>

          <h2 className={headingClass}>4. AI-assisted matching</h2>
          <p className={paragraphClass}>AI ranking and matching are decision-support tools. Results may be incomplete, inaccurate, or biased and do not guarantee a job, interview, or successful hire. Employers are responsible for reviewing candidates fairly, verifying relevant information, and making final hiring decisions. Candidates should independently assess opportunities and employers before applying or sharing additional information.</p>

          <h2 className={headingClass}>5. User content and service availability</h2>
          <p className={paragraphClass}>You retain responsibility for content you provide. You give Outsauce permission to process and display that content as needed to provide the marketplace features you use. We may modify, suspend, or discontinue a feature, and we do not guarantee uninterrupted availability or any particular hiring outcome.</p>

          <h2 className={headingClass}>6. Termination</h2>
          <p className={paragraphClass}>You may stop using Outsauce at any time. We may suspend or terminate access for a violation of these Terms, security concerns, or where required by law. Terms that by their nature should continue after termination will remain in effect.</p>

          <h2 className={headingClass}>7. Contact</h2>
          <p className={paragraphClass}>Questions about these Terms can be sent to <a className="font-semibold text-brand-red hover:underline" href="mailto:outsauce.official@gmail.com">outsauce.official@gmail.com</a>.</p>
        </motion.article>
      </main>

      <footer className="relative z-10 mt-auto border-t border-black/[0.08] bg-white/50 backdrop-blur-xl dark:border-white/[0.08] dark:bg-brand-navy/50">
        <div className="mx-auto flex max-w-4xl flex-col items-center justify-between gap-5 px-6 py-8 sm:flex-row"><OutsauceLogo className="h-7" /><nav className="flex gap-6 text-sm font-medium text-text-muted"><Link href="/privacy" className="hover:text-text-main">Privacy</Link><Link href="/learn-more" className="hover:text-text-main">Learn more</Link></nav><p className="text-sm text-text-muted">© {new Date().getFullYear()} Outsauce. All rights reserved.</p></div>
      </footer>
    </div>
  );
}
