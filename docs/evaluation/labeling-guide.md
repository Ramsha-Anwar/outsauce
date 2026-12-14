# Outsauce Human Labeling Guide

This guide defines how human annotators assign relevance labels to `(profile, opportunity)` pairs for the PR-10 evaluation.

## Relevance Scale (0–3)

| Label | Meaning | Criteria |
| :---: | :--- | :--- |
| **0** | **Not relevant** | Role, core skills, and domain do not align, or there is a hard mismatch (e.g., incompatible location/onsite requirement or completely different discipline). |
| **1** | **Weak match** | Minor overlap (e.g., 1–2 tangential skills or adjacent domain), but missing most core requirements or target role alignment. |
| **2** | **Good match** | Solid fit on target role and most required skills; minor gaps (e.g., 1 secondary tool missing, or hybrid vs remote preference) that would not disqualify the candidate. |
| **3** | **Excellent match** | Strong alignment across target role, primary tech stack/skills, and location/work mode. Candidate is an immediate fit. |

## Concrete Examples

### Label 0 — Not Relevant

- **Example 0A (Discipline mismatch)**:
  - *Profile*: Skills `["React", "TypeScript", "Next.js"]`, Target Roles `["Frontend Developer"]`, Location `"Lahore, Pakistan"`.
  - *Opportunity*: `"Senior Embedded C++ Firmware Engineer"` in `"Islamabad (Onsite)"` requiring RTOS, STM32, and C++.
  - *Why 0*: Completely different engineering discipline and tech stack, plus onsite location mismatch.
- **Example 0B (Skill & role mismatch)**:
  - *Profile*: Skills `["Python", "SQL", "Power BI"]`, Target Roles `["Data Analyst"]`, Location `"Karachi, Pakistan"`.
  - *Opportunity*: `"SAP FICO Functional Consultant"` in `"Karachi (Onsite)"` requiring SAP S/4HANA finance configuration and accounting certification.
  - *Why 0*: No overlap in tools or target role despite sharing the same city.

### Label 1 — Weak Match

- **Example 1A (Tangential skill overlap, wrong role)**:
  - *Profile*: Skills `["Node.js", "Express", "PostgreSQL", "Docker"]`, Target Roles `["Backend Engineer"]`, Location `"Remote (Pakistan)"`.
  - *Opportunity*: `"DevOps & Site Reliability Engineer"` in `"Lahore (Onsite)"` requiring Kubernetes, Terraform, AWS IAM, and CI/CD pipelines, with Docker as a minor plus.
  - *Why 1*: Shares Docker and general backend awareness, but the primary role and core infrastructure stack do not match, and location is onsite.
- **Example 1B (Adjacent stack, heavy missing requirements)**:
  - *Profile*: Skills `["HTML", "CSS", "JavaScript", "React"]`, Target Roles `["Junior Frontend Developer"]`, Location `"Islamabad, Pakistan"`.
  - *Opportunity*: `"Full Stack Java & Angular Architect"` in `"Remote"` requiring Spring Boot, Microservices, Angular, and 6+ years of enterprise architecture.
  - *Why 1*: Both are web development, but the candidate is frontend React while the role demands senior Java backend and Angular.

### Label 2 — Good Match

- **Example 2A (Strong skill overlap, minor secondary gap)**:
  - *Profile*: Skills `["Python", "Django", "PostgreSQL", "REST APIs"]`, Target Roles `["Backend Developer", "Python Developer"]`, Location `"Lahore, Pakistan"`.
  - *Opportunity*: `"Python Backend Engineer"` in `"Lahore (Hybrid)"` requiring Python, FastAPI or Django, PostgreSQL, and Redis.
  - *Why 2*: Role, location, and core stack align well; Redis is a minor gap the candidate can pick up quickly.
- **Example 2B (Role and stack match, slight location friction)**:
  - *Profile*: Skills `["Flutter", "Dart", "Firebase", "REST APIs"]`, Target Roles `["Mobile App Developer"]`, Location `"Karachi, Pakistan"`.
  - *Opportunity*: `"Flutter Mobile Developer"` in `"Remote (Pakistan)"` requiring Flutter, Dart, state management (Bloc/Riverpod), and Firebase.
  - *Why 2*: Core mobile stack and role fit well; marked `2` instead of `3` if the candidate has not listed state management libraries explicitly or prefers onsite/hybrid.

### Label 3 — Excellent Match

- **Example 3A (Exact role, stack, and location match)**:
  - *Profile*: Skills `["TypeScript", "Next.js", "React", "Tailwind CSS", "Node.js"]`, Target Roles `["Frontend Engineer", "Full Stack Developer"]`, Location `"Remote (Pakistan)"`.
  - *Opportunity*: `"Frontend Engineer (Next.js / TypeScript)"` in `"Remote (Pakistan)"` requiring React, Next.js, TypeScript, and Tailwind CSS.
  - *Why 3*: Every primary skill, the target role, and the remote work mode match directly.
- **Example 3B (Exact match for data/ML profile)**:
  - *Profile*: Skills `["Python", "PyTorch", "Pandas", "Scikit-learn", "SQL"]`, Target Roles `["Machine Learning Engineer", "Data Scientist"]`, Location `"Islamabad, Pakistan"`.
  - *Opportunity*: `"Junior Machine Learning Engineer"` in `"Islamabad (Hybrid)"` requiring Python, PyTorch, Scikit-learn, and SQL data pipelines.
  - *Why 3*: Core ML stack, target role, and city align completely.

## Handling Ambiguity

When a pair feels borderline (e.g., between `1` and `2`, or `2` and `3`):

1. **Always write a clear `rationale`**: State which skills/roles matched, which requirements were missing, and why you chose the lower or higher label.
2. **Check dealbreakers first**: If the job requires onsite presence in a different city with no relocation/remote option, cap the score at `1` (or `0` if skills also miss).
3. **Do not assume unlisted skills**: Judge only from the skills and roles present in `profileSummary`. Do not infer that a React developer knows Vue or Angular unless stated.
4. **Flag tricky cases**: Note in `rationale` if the job title is misleading compared to the description excerpt (judge by the description, not just the title).

## Dataset Size & Splits

- **Minimum**: **100** labeled `(profile, opportunity)` pairs.
- **Recommended split balance**: Roughly 20% `train`, 20% `dev`, 60% `test` (or at least 60 pairs in `test` for stable Precision@10 and NDCG@10 estimates).
- Ensure a mix of `0`, `1`, `2`, and `3` labels rather than only obvious matches.

## Consistency Rules

1. **Strict grounding**: Only use `profileSummary` and the opportunity fields—never external knowledge about companies or candidates.
2. **No PII**: Never include real names, emails, phone numbers, or CVs. Use anonymized IDs (`anon_user_001`, `annotator_a`).
3. **Uniformity**: Apply the same criteria across all pairs regardless of whether a pair came from `rule_based` or `ai` candidates.
4. **Schema compliance**: Every entry must validate against [`dataset-schema.json`](../../eval/dataset-schema.json).

## Where to Store Labels

- Save the full labeled dataset to: `../../eval/datasets/labeled_pairs.json`
- This path is **gitignored until consented** to protect user profile data and prevent accidental commits of unreviewed data.
- Keep [`sample-dataset.json`](../../eval/sample-dataset.json) as the committed 5-pair reference example.
