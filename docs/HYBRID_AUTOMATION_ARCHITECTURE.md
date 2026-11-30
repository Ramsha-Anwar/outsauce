# Hybrid Automation Architecture (n8n + NestJS)

**Status:** Approved & Core Implemented  
**Date:** 2026-11-30

## 1. Objective
To fulfill the FYP requirement of "AI and Automation" while maintaining strong software engineering practices (type safety, unit testing, and custom logic). We adopt a **Hybrid Architecture** where n8n acts as the orchestrator, and NestJS handles the core business logic.

## 2. Architecture Split

### Layer 1: Core Data Pipeline (NestJS / TypeScript) - **COMPLETED**
This layer is responsible for the heavy lifting and data integrity. 
- **Job Ingestion:** Fetching from APIs via custom Adapters (Himalayas, SkillzDunya, Remotive, Jobicy, RemoteOK, Arbeitnow).
- **Normalization:** Parsing complex salary ranges, dates, and mapping to `NormalizedOpportunity`.
- **Validation & Deduplication:** Ensuring no fake jobs and preventing duplicates using `(source_key, external_id)` constraints.
- **Testing:** Covered by 130+ unit tests to ensure edge cases (e.g., weird salary formats) are handled.

**Why not n8n here?** n8n lacks strict type validation and cannot handle complex custom parsing (like Pakistani salary ranges) reliably. Doing this in code proves core engineering competency.

### Layer 2: Orchestration & AI Processing (n8n) - **FUTURE (PR-07 & PR-10)**
This layer handles background workflows and AI integration.
- **Scheduled Ingestion (CRON):** n8n triggers the NestJS `/api/opportunities/sync` endpoint every 6 hours to fetch fresh jobs automatically.
- **AI Ranking & Explanation (PR-10):** We are using NestJS for AI logic to maintain testability. n8n will be used to schedule batch evaluations and save scores back to the database.
- **Updating DB:** n8n saves the AI-generated scores back into the database via a Supabase node.

## 3. FYP Viva Defense Strategy
When asked: *"Why did you use n8n if you can code?"*

**Answer:** 
> "I used a hybrid approach. n8n is used purely as an **Orchestrator** for scheduled CRON jobs and AI integrations. The actual **Data Ingestion, Scraping, and Normalization** is written in NestJS (TypeScript). This is because no-code tools cannot handle complex edge cases like parsing 'PKR 75,000' or strict TypeScript type checking. By separating the concerns, I have 100% test coverage on the core logic, while n8n handles the background automation, fulfilling both engineering rigor and modern automation requirements."

## 4. Implementation Roadmap
- [x] Core Adapters & Normalization (NestJS) - 6 Sources Live
- [x] UI Fixes & Parallel Sync
- [ ] AI Integration (PR-10 - Currently in progress)
- [ ] Employer Side (CV Parsing & Candidate Search)
- [ ] n8n Workflow Setup (CRON + AI Node)