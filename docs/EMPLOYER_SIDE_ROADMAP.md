# Employer Side (Talent Marketplace) — Future Roadmap

**Date:** 2026-11-30
**Status:** Planned (Post PR-10)
**Cost Constraint:** $0 (Will reuse existing AI free-tier infrastructure).

## 1. The Strategy (Two-Sided Marketplace)
Currently, Outsauce is a Job Board (Job Seekers -> find Jobs). 
We are upgrading this to a **Two-Sided AI Marketplace**. 
- **Job Seekers:** Continue to find and save jobs.
- **Employers:** Can search for candidates from our database based on specific requirements.

## 2. Core Features to Build
1. **CV Upload & AI Parsing:**
   - Job seekers can upload a PDF CV.
   - AI (using NVIDIA Nemotron, Gemini, and Baidu ERNIE via the existing provider chain) will extract skills, experience, and education.
   - This auto-fills their profile, but the user can manually edit/reduce the extracted data.
2. **Employer Dashboard:**
   - A new `user_type: 'employer'` will see a search interface.
   - Employer enters keywords (e.g., "React Developer, Lahore").
3. **Candidate Matching & Ranking:**
   - The system queries the database for users with `is_discoverable = true`.
   - It uses the same AI ranking logic (baseline + AI) to rank candidates based on the employer's prompt.
4. **Direct Outreach (No In-App Chat):**
   - If a candidate is a good match, the employer sees the candidate's email or LinkedIn URL.
   - Employer contacts them directly. No complex in-app messaging needed.

## 3. Technical Implementation Plan (Estimated 4-5 Days)
- **Day 1:** Supabase Storage setup for PDFs. API endpoint for upload.
- **Day 2:** AI CV Parsing logic (PDF -> text -> AI JSON extraction).
- **Day 3:** Employer UI (Search bar, Candidate cards).
- **Day 4:** Candidate search API + AI Ranking integration.
- **Day 5:** RLS security checks (Employers can only see `is_discoverable = true` profiles) + Testing.

## 4. FYP Defense Story (Viva)
"This project is not just a job board. It is a two-sided AI economy. The AI parses resumes for job seekers to match them with jobs, and allows employers to search for top talent using the exact same AI infrastructure."
