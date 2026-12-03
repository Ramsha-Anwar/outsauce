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

export default function PrivacyPage() {
  const { theme } = useTheme();
  const mounted = useMounted();

  return (
    <div className="relative flex min-h-screen flex-col font-sans selection:bg-brand-red/30 selection:text-text-main">
      {mounted && <EtherealDust isLightMode={theme === "light"} />}
      <header className="relative z-10 mx-auto w-full max-w-4xl px-6 pb-10 pt-12">
        <Link href="/"><Button variant="outline" className="gap-2 rounded-full border-black/10 bg-white/50 text-text-main hover:bg-white dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10"><ArrowLeft className="h-4 w-4" /> Back to home</Button></Link>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }} className="mt-12">
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-brand-red">Your information</p>
          <h1 className="text-4xl font-extrabold tracking-tight text-text-main sm:text-5xl">Privacy Policy</h1>
          <p className="mt-4 text-text-muted">Last updated: December 3, 2026</p>
        </motion.div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-4xl flex-1 px-6 pb-20">
        <motion.article initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.08 }} className="rounded-[2rem] border border-black/[0.08] bg-white/85 p-7 shadow-xl shadow-black/[0.04] backdrop-blur-xl dark:border-white/[0.08] dark:bg-white/[0.035] sm:p-10">
          <p className={paragraphClass}>This policy explains how Outsauce handles information when candidates and employers use our two-sided job marketplace.</p>

          <h2 className={headingClass}>1. Information we collect</h2>
          <p className={paragraphClass}>We collect information you provide to create and use an account, including your name, email address, profile details, skills, experience, location, and information you choose to share. Employers may provide job descriptions and application instructions. Candidates may upload a CV and save opportunities.</p>
          <p className={paragraphClass}>We also process service and device information needed to operate and secure the platform, such as authentication records, feature activity, browser details, and technical logs.</p>

          <h2 className={headingClass}>2. How we use information</h2>
          <ul className="mb-6 list-disc space-y-2 pl-6">
            <li className={itemClass}>Create and maintain candidate, employer, and job-posting features.</li>
            <li className={itemClass}>Rank opportunities against candidate profile information and help employers search candidate profiles.</li>
            <li className={itemClass}>Parse a CV when you upload one and, if you choose, use the extracted details to fill profile fields.</li>
            <li className={itemClass}>Provide saved jobs, notifications, account support, and platform security.</li>
          </ul>

          <h2 className={headingClass}>3. AI data processing and CV uploads</h2>
          <p className={paragraphClass}>When you upload a CV, we store the PDF with its upload record, extract text from it, and send that text to a configured third-party AI provider (which may include Groq, Gemini, or OpenRouter) to identify skills, experience, education, and contact details. The parsed result is returned for your review and may be saved to your profile if you choose the profile auto-fill feature.</p>
          <p className={paragraphClass}>Outsauce does not use CV content to train an Outsauce model. Third-party providers process prompts under their own terms, model choices, account tiers, and privacy settings. Their retention and model-training practices can differ. For example, Google’s Gemini API documentation distinguishes free and paid service data use, and OpenRouter notes that provider-side practices may vary by model. Therefore, we cannot promise that CV text sent through every possible provider configuration is never used by a provider to improve or train models. We aim to use inference configurations with appropriate data controls; the active provider and model depend on deployment settings.</p>
          <p className={paragraphClass}>Review the current <a className="font-semibold text-brand-red hover:underline" href="https://console.groq.com/docs/your-data" target="_blank" rel="noreferrer">Groq data controls</a>, <a className="font-semibold text-brand-red hover:underline" href="https://ai.google.dev/gemini-api/docs/pricing" target="_blank" rel="noreferrer">Gemini API data-use terms</a>, and <a className="font-semibold text-brand-red hover:underline" href="https://openrouter.ai/privacy" target="_blank" rel="noreferrer">OpenRouter privacy policy</a> for details on the relevant service and model configuration.</p>
          <p className={paragraphClass}>Only upload a CV you are permitted to share. Review the extracted information before saving it, and avoid including information that is not needed for your job search.</p>

          <h2 className={headingClass}>4. Candidate visibility and sharing</h2>
          <p className={paragraphClass}>Employers can search candidate profiles that are marked discoverable. You control this setting in your profile. Information you choose to include in a discoverable profile may be shown to employers using candidate search. When you apply or contact another user, information you submit is shared as needed to support that interaction.</p>
          <p className={paragraphClass}>We use service providers to host, secure, and operate Outsauce. We share information with them only as needed to provide those services, and we may disclose information when required by law or to protect the platform and its users.</p>

          <h2 className={headingClass}>5. Retention and security</h2>
          <p className={paragraphClass}>We retain account, profile, CV, and activity information for as long as needed to operate the features described in this policy, meet legal obligations, resolve disputes, and protect the service. You may contact us to request access, correction, or deletion; some records may need to be retained where required by law or for legitimate security purposes.</p>
          <p className={paragraphClass}>We use technical and organizational safeguards intended to protect information. No internet transmission or storage system can be guaranteed completely secure.</p>

          <h2 className={headingClass}>6. Cookies and service preferences</h2>
          <p className={paragraphClass}>Outsauce and its hosting or authentication providers may use cookies or similar technologies to keep you signed in, protect sessions, and remember service preferences. Blocking these technologies may affect sign-in or other platform features.</p>

          <h2 className={headingClass}>7. Your choices and contact</h2>
          <p className={paragraphClass}>You can update many profile details and your discoverability setting from your account. For privacy questions or requests to access, correct, or delete information, contact <a className="font-semibold text-brand-red hover:underline" href="mailto:outsauce.official@gmail.com">outsauce.official@gmail.com</a>.</p>
        </motion.article>
      </main>

      <footer className="relative z-10 mt-auto border-t border-black/[0.08] bg-white/50 backdrop-blur-xl dark:border-white/[0.08] dark:bg-brand-navy/50">
        <div className="mx-auto flex max-w-4xl flex-col items-center justify-between gap-5 px-6 py-8 sm:flex-row"><OutsauceLogo className="h-7" /><nav className="flex gap-6 text-sm font-medium text-text-muted"><Link href="/terms" className="hover:text-text-main">Terms</Link><Link href="/learn-more" className="hover:text-text-main">Learn more</Link></nav><p className="text-sm text-text-muted">© {new Date().getFullYear()} Outsauce. All rights reserved.</p></div>
      </footer>
    </div>
  );
}
