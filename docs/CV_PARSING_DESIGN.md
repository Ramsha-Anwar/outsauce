# CV Parsing Feature — Architecture & Design Document

- **Project:** Outsauce (Two-Sided AI Marketplace)
- **Feature:** Employer Side — CV Parsing & Profile Auto-Fill
- **Reference:** [`docs/EMPLOYER_SIDE_ROADMAP.md`](./EMPLOYER_SIDE_ROADMAP.md) (Day 1–2 tasks)
- **Cost Constraint:** `$0` out-of-pocket — reuses existing AI infrastructure (`Groq → Gemini → OpenRouter` fallback chain)
- **Status:** Approved design; CV backend and dashboard upload/profile-review UI are implemented. Manual Supabase Cloud E2E remains pending; see the progress tracker for evidence and open checks.
- **Timeline:** 5 days (Day 1–2: Backend, Day 3–4: Frontend, Day 5: Testing & Security)

---

## 1. Overview & Business Value

### What is CV Parsing & Why We Need It
CV Parsing is an automated ingestion pipeline that allows job seekers to upload a PDF resume, extracts raw text from the document, and uses an LLM to convert unstructured resume content into structured profile attributes (`skills`, `experience`, `education`, `contact`, and `summary`).

Manual profile entry creates onboarding friction, results in sparse or inconsistent skill tags, and limits searchability. Automated CV parsing lowers onboarding effort to a single file upload while producing clean, normalized data that improves both job matching and candidate discovery.

### How It Enables the Two-Sided Marketplace
Outsauce is evolving from a job-seeker-only discovery tool into a **Two-Sided AI Marketplace**:
1. **Supply Side (Job Seekers):** Resumes are parsed into structured, normalized skills and experience so job seekers receive higher-precision job recommendations without tedious manual form filling.
2. **Demand Side (Employers):** Structured candidate profiles populate a searchable, rankable talent pool, enabling employers to search and rank candidates against job requirements using the exact same AI ranking infrastructure.

### End-to-End User Journey
```
Job seeker uploads PDF CV
  → AI extracts structured skills, experience, education & summary
  → User reviews & optionally edits parsed fields
  → Profile is auto-filled (and discoverable when opted in)
  → Employers can search and rank matching candidates
```

### FYP Viva Story
> *"This project is not just a job board. It is a two-sided AI economy. The AI parses resumes for job seekers to match them with jobs, and allows employers to search for top talent using the exact same AI infrastructure."*

---

## 2. Data Flow Diagram

```text
User uploads PDF
    ↓
Frontend validates (file type = application/pdf, size <= 5MB)
    ↓
POST /api/cv/upload (multipart/form-data)
    ↓
NestJS validates magic bytes (PDF header: %PDF-), MIME type, and size
    ↓
Upload to Supabase Storage (private bucket: cv-uploads, path: {userId}/{uploadId}/{filename})
    ↓
Create cv_uploads record (parsing_status: 'pending')
    ↓
Return uploadId to frontend (201 Created)
    ↓
User clicks "Parse CV"
    ↓
POST /api/cv/parse (uploadId, autoFillProfile?)
    ↓
Verify ownership & update parsing_status to 'parsing'
    ↓
Download PDF from Supabase Storage
    ↓
Extract text using pdf-parse library
    ↓
Send text to AI service (reuse existing Groq → Gemini → OpenRouter fallback)
    ↓
AI returns structured JSON (skills, experience, education, contact, summary)
    ↓
Validate and normalize AI response
    ↓
Update cv_uploads record (parsing_status: 'completed', parsed_json: {...})
    ↓
Optionally auto-fill profiles table (user can review & edit)
    ↓
Return parsed data to frontend (200 OK)
```

---

## 3. Database Schema

### 3.1 `cv_uploads` Table

```sql
CREATE TABLE public.cv_uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL, -- Supabase storage path: {userId}/{uploadId}/{filename}
  original_filename TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type = 'application/pdf'),
  parsed_json JSONB, -- AI-extracted structured data
  parsing_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (parsing_status IN ('pending', 'parsing', 'completed', 'failed')),
  parsing_error TEXT, -- Error message if failed
  auto_filled_profile BOOLEAN DEFAULT false, -- Whether profile was auto-filled
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX cv_uploads_user_id_idx ON public.cv_uploads(user_id);
CREATE INDEX cv_uploads_parsing_status_idx ON public.cv_uploads(parsing_status);
CREATE INDEX cv_uploads_created_at_idx ON public.cv_uploads(created_at DESC);

-- RLS Policies
ALTER TABLE public.cv_uploads ENABLE ROW LEVEL SECURITY;

-- Users can only SEE their own uploads
CREATE POLICY "Users see own cv_uploads"
ON public.cv_uploads FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Users can INSERT their own uploads
CREATE POLICY "Users insert own cv_uploads"
ON public.cv_uploads FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- Users can UPDATE their own uploads (mark as parsed / auto-filled)
CREATE POLICY "Users update own cv_uploads"
ON public.cv_uploads FOR UPDATE
TO authenticated
USING (user_id = auth.uid());

-- Deny anon access
REVOKE ALL ON public.cv_uploads FROM anon;
```

### 3.2 Add CV-Related Fields to `profiles` Table (Optional)

```sql
-- Add CV-specific fields to profiles (if not already present)
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS extracted_skills TEXT[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS extracted_experience JSONB DEFAULT '[]',
ADD COLUMN IF NOT EXISTS extracted_education JSONB DEFAULT '[]',
ADD COLUMN IF NOT EXISTS cv_last_uploaded_at TIMESTAMPTZ;
```

---

## 4. API Contract

All endpoints require a valid Supabase JWT in the `Authorization: Bearer <supabase_access_token>` header and enforce user ownership.

### 4.1 Upload Endpoint

```http
POST /api/cv/upload
Content-Type: multipart/form-data
Authorization: Bearer <supabase_access_token>
```

**Request:**
- `file`: PDF file (max `5MB`, validated by MIME type and `%PDF-` magic bytes)

**Response (`201 Created`):**
```json
{
  "uploadId": "uuid",
  "storagePath": "userId/uploadId/filename.pdf",
  "filename": "resume.pdf",
  "fileSize": 1024000,
  "status": "pending"
}
```

**Error Responses:**
- `400 Bad Request`: Invalid file type (not PDF)
- `400 Bad Request`: File too large (`> 5MB`)
- `400 Bad Request`: Invalid PDF (magic bytes check failed)
- `401 Unauthorized`: Missing or invalid access token
- `500 Internal Server Error`: Supabase Storage upload or DB insert failed

### 4.2 Parse Endpoint

```http
POST /api/cv/parse
Content-Type: application/json
Authorization: Bearer <supabase_access_token>
```

**Request:**
```json
{
  "uploadId": "uuid",
  "autoFillProfile": true
}
```
*(Note: `autoFillProfile` is optional and defaults to `false`.)*

**Response (`200 OK`):**
```json
{
  "uploadId": "uuid",
  "status": "completed",
  "parsedData": {
    "skills": ["React", "Node.js", "TypeScript"],
    "experience": [
      {
        "role": "Software Engineer",
        "company": "Tech Corp",
        "duration": "2 years",
        "description": "Built full-stack applications"
      }
    ],
    "education": [
      {
        "degree": "BS Computer Science",
        "institution": "FAST University",
        "year": "2020"
      }
    ],
    "contact": {
      "email": "user@example.com",
      "phone": "+92-300-1234567",
      "linkedin": "https://linkedin.com/in/username"
    },
    "summary": "Experienced software engineer with expertise in..."
  },
  "autoFilledProfile": true
}
```

**Error Responses:**
- `400 Bad Request`: Invalid `uploadId` format or missing `uploadId`
- `400 Bad Request`: CV parsing failed (AI error or malformed output)
- `401 Unauthorized`: Missing or invalid access token
- `403 Forbidden`: User does not own this upload
- `500 Internal Server Error`: PDF download or `pdf-parse` text extraction failed

### 4.3 List Uploads Endpoint

```http
GET /api/cv/uploads?page=1&pageSize=10
Authorization: Bearer <supabase_access_token>
```

**Response (`200 OK`):**
```json
{
  "uploads": [
    {
      "id": "uuid",
      "filename": "resume.pdf",
      "fileSize": 1024000,
      "status": "completed",
      "parsedData": {
        "skills": ["React", "Node.js", "TypeScript"],
        "experience": [],
        "education": [],
        "contact": {
          "email": "user@example.com",
          "phone": null,
          "linkedin": null
        },
        "summary": "..."
      },
      "autoFilledProfile": true,
      "createdAt": "2026-12-02T10:00:00Z"
    }
  ],
  "totalCount": 5,
  "page": 1,
  "pageSize": 10
}
```

---

## 5. AI Prompt Template

### 5.1 CV Extraction Prompt

```typescript
const CV_EXTRACTION_PROMPT = `
You are a CV parser. Extract structured information from the following CV text.

Return ONLY valid JSON in this exact format:
{
  "skills": ["skill1", "skill2", "skill3"],
  "experience": [
    {
      "role": "Software Engineer",
      "company": "Company Name",
      "duration": "2 years",
      "description": "Brief description of responsibilities"
    }
  ],
  "education": [
    {
      "degree": "BS Computer Science",
      "institution": "University Name",
      "year": "2020"
    }
  ],
  "contact": {
    "email": "user@example.com",
    "phone": "+92-xxx-xxxxxxx",
    "linkedin": "https://linkedin.com/in/username"
  },
  "summary": "Brief professional summary"
}

Rules:
- If a field is not found, use null or empty array
- Skills should be normalized (e.g., "React.js" → "React")
- Extract only factual information from the CV
- Do not infer or fabricate information
- Return ONLY JSON, no markdown, no explanations

CV Text:
{cv_text}
`;
```

### 5.2 AI Service Integration Parameters
- **Shared AI Service:** `apps/api/src/modules/ai/ai.service.ts`
- **Provider Chain:** `Groq → Gemini → OpenRouter` (CV service chain; the configured OpenRouter model is selected through existing environment configuration)
- **Cost:** `$0` (free tiers only)
- **Temperature:** `0.1` (low variance for deterministic structured extraction)
- **Max Tokens:** `2000`
- **Response Format:** JSON (`json_object` / strict JSON parsing)

---

## 6. Security Considerations

### 6.1 File Validation
- **Magic Bytes Check:** Inspect the first 5 bytes of the uploaded buffer for the PDF signature (`%PDF-`). Never rely solely on file extensions or client-provided `Content-Type`.
- **Size Limit:** Enforce a strict `5MB` (`5 * 1024 * 1024` bytes) maximum upload limit at both Multer/API and frontend layers.
- **MIME Type Check:** Require `application/pdf` in addition to magic bytes validation.
- **Filename Sanitization:** Strip path traversal characters (`..`, `/`, `\`) from `original_filename` before constructing storage paths.
- **Virus Scanning:** Out of scope for `$0` budget; noted as a future enhancement (Section 13).

### 6.2 Supabase Storage Security
- **Private Bucket:** Store files in a private bucket named `cv-uploads` (no public URLs).
- **Scoped Path Format:** `{userId}/{uploadId}/{filename}` ensures strict per-user folder isolation.
- **Storage RLS:** Configure Supabase Storage policies so authenticated users can only read/write objects whose path prefix matches `auth.uid()`.
- **Signed URLs:** Generate short-lived signed URLs (e.g., 1-hour expiry) when temporary download access is required.

```sql
-- Supabase Storage RLS Policies for 'cv-uploads' bucket
-- Note: These must be applied via Supabase Dashboard or Storage Migration

-- 1. Allow users to upload ONLY to their own folder: {userId}/...
CREATE POLICY "Users can upload to own folder"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'cv-uploads' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- 2. Allow users to read/download ONLY their own files
CREATE POLICY "Users can read own files"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'cv-uploads' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- 3. Deny all public/anon access to the bucket
ALTER BUCKET cv-uploads SET PUBLIC false;
```

### 6.3 Database RLS Policies
- Row Level Security (`ENABLE ROW LEVEL SECURITY`) is enforced on `public.cv_uploads`.
- Authenticated users can `SELECT`, `INSERT`, and `UPDATE` only rows where `user_id = auth.uid()`.
- Anonymous (`anon`) role access is explicitly revoked (`REVOKE ALL ON public.cv_uploads FROM anon`).
- Backend service-role operations still verify `user_id` ownership against the authenticated JWT before acting on any `uploadId`.

### 6.4 AI Response Validation
- Parse and validate all AI JSON responses against a strict schema (e.g., `zod`) before persisting to `parsed_json` or updating `profiles`.
- Strip unexpected keys and coerce/bound arrays and strings to prevent oversized payloads or injection into downstream prompts.
- Handle malformed AI output gracefully—log structured error details internally, record `parsing_status = 'failed'`, and never crash the request handler.

### 6.5 Service-Role Authorization Check
When `autoFillProfile: true` is requested, the NestJS API uses `getAdminClient()` (the Supabase service-role client) to update the `profiles` table, which **bypasses RLS**. Before invoking the service-role client, the API must perform a mandatory ownership check on the `cv_uploads` record to prevent a user from forcing the API to overwrite another user's profile:

```typescript
// CRITICAL SECURITY CHECK before using service-role client
// The service-role client bypasses RLS, so we MUST verify ownership manually.

async autoFillProfile(uploadId: string, userId: string, parsedData: ParsedCvData) {
  // 1. Fetch the CV upload record
  const cvUpload = await this.cvRepository.findById(uploadId);

  // 2. STRICT OWNERSHIP CHECK (Prevents privilege escalation)
  if (cvUpload.user_id !== userId) {
    throw new ForbiddenException('Cannot auto-fill profile from another user\'s CV');
  }

  // 3. SAFE: Now use service-role client to update the profiles table
  await this.supabaseAdmin
    .from('profiles')
    .update({
      extracted_skills: parsedData.skills,
      extracted_experience: parsedData.experience,
      extracted_education: parsedData.education,
      cv_last_uploaded_at: new Date().toISOString()
    })
    .eq('id', userId);

  // 4. Mark as auto-filled in cv_uploads
  await this.cvRepository.updateStatus(uploadId, 'completed', true);
}
```

---

## 7. Reuse of Existing AI Infrastructure

### 7.1 Existing AI Service
- **Location:** `apps/api/src/modules/ai/ai.service.ts`
- **Provider Chain:** `Groq → Gemini → OpenRouter` (inference-only `AiService`; no usage tracking or billing hooks)
- **Budget:** `$0` (free tiers only)
- **Status:** Implemented for CV parsing after PR-10; see `apps/api/src/modules/ai/ai.service.ts`. This CV chain is separate from the opportunity ranking provider sequence.

### 7.2 Integration Approach (Design Pattern)
The CV service delegates LLM calls to the shared `AiService` rather than introducing new SDKs, API keys, or billing dependencies:

```typescript
// Conceptual integration in cv.service.ts (design reference only)
async extractCvData(cvText: string): Promise<ParsedCvData> {
  const prompt = CV_EXTRACTION_PROMPT.replace('{cv_text}', cvText);

  // Reuse existing AI service
  const aiResponse = await this.aiService.generate({
    prompt,
    temperature: 0.1,
    maxTokens: 2000,
    responseFormat: 'json'
  });

  // Parse and validate
  const parsed = JSON.parse(aiResponse);
  return this.validateParsedCv(parsed);
}
```

---

## 8. Error Handling Strategy

### 8.1 Upload Errors
- Unsupported MIME type or non-PDF extension → `400 Bad Request`
- File exceeds `5MB` → `400 Bad Request`
- Magic bytes do not match `%PDF-` → `400 Bad Request`
- Supabase Storage upload or DB insert failure → `500 Internal Server Error` (clean up orphaned storage object if DB insert fails)

### 8.2 Parsing Errors
- PDF download or `pdf-parse` text extraction failure (e.g., corrupted or encrypted PDF) → set `parsing_status = 'failed'`, store `parsing_error`, return `500 Internal Server Error`
- Empty extracted text (e.g., scanned image-only PDF) → set `parsing_status = 'failed'` with a clear user-facing message recommending text-based PDFs or manual entry
- AI response malformed or fails schema validation → set `parsing_status = 'failed'`, log error, return `400 Bad Request`
- AI provider timeout / rate limit → rely on `Groq → Gemini → OpenRouter` fallback chain (and single retry on transient failure), then mark `parsing_status = 'failed'` if all providers fail

### 8.3 Graceful Degradation
- **Manual Fallback:** If CV parsing fails, users can always complete or edit their profile manually.
- **Partial Extraction Preservation:** If the AI extracts some sections (e.g., `skills` populated, `experience` empty), save the valid partial data rather than discarding the entire parse.
- **Observability:** Log provider used, latency, and sanitized error messages for debugging without logging raw PII/CV text in production logs.

---

## 9. Estimated Timeline (5 Days)

### Day 1: Supabase Storage + Upload Endpoint
- Create private Supabase Storage bucket `cv-uploads` with user-scoped policies.
- Create `public.cv_uploads` table, indexes, and RLS policies.
- Implement `POST /api/cv/upload` with Multer, size limit, MIME check, and `%PDF-` magic-byte validation.
- Write unit tests for upload validation and storage path generation.

### Day 2: PDF Parsing + AI Integration
- Install `pdf-parse` and implement PDF text extraction service.
- Implement `POST /api/cv/parse` and `GET /api/cv/uploads`.
- Integrate `CV_EXTRACTION_PROMPT` with `AiService` (`Groq → Gemini → OpenRouter`).
- Add strict Zod validation/normalization for `parsed_json`.
- Write unit tests for PDF extraction, AI parsing, and validation.

### Day 3: Frontend Upload Component
- Build CV upload UI component (drag-and-drop + file picker) with client-side PDF/size validation.
- Display upload and parsing progress states (`pending` → `parsing` → `completed` / `failed`).
- Render an editable preview of extracted `skills`, `experience`, `education`, `contact`, and `summary`.

### Day 4: Profile Auto-Fill Logic
- Implement profile auto-fill mapping from `parsedData` into `profiles` (with explicit user confirmation).
- Handle partial extraction gracefully (merge/update only confirmed fields).
- Add "Edit Profile" navigation and upload history list (`GET /api/cv/uploads`).

### Day 5: Testing + Security Verification
- Run integration tests covering `upload → parse → auto-fill`.
- Verify RLS isolation (User A cannot read, parse, or overwrite User B's uploads or storage objects).
- Manually test with 5–10 real CVs (varied layouts, partial sections, scanned PDF edge case).
- Complete security review and update project documentation.

---

## 10. FYP Viva Story

**Question:** *"How does your project support employers?"*

**Answer:**
> "Outsauce is a Two-Sided AI Marketplace. For job seekers, we provide AI-powered job matching from 6 verified sources. For employers, we allow them to search for top talent from our candidate database.
>
> The key innovation is that we use the **same AI infrastructure** for both sides:
> 1. Job seekers upload their CV → AI parses skills, experience, and education → Profile is auto-filled.
> 2. Employers search for candidates → AI ranks candidates based on job requirements.
> 3. Both use the same `Groq → Gemini → OpenRouter` fallback chain.
>
> This demonstrates architectural reusability, `$0` cost-efficiency, and a unified AI strategy across the platform."

---

## 11. Dependencies & Prerequisites

### 11.1 Backend Dependencies
- `pdf-parse` — Extract plain text from uploaded PDF buffers.
- `multer` (and `@types/multer`) — Handle `multipart/form-data` file uploads in NestJS.
- `@supabase/supabase-js` — Private Storage upload/download and database operations (already installed).
- `zod` — Validate and normalize structured AI JSON output (already installed).

### 11.2 Supabase Setup
- Create private Storage bucket: `cv-uploads`.
- Configure Storage RLS policies so users can only access `{userId}/*` matching `auth.uid()`.
- Apply `cv_uploads` table DDL and RLS policies (plus optional `profiles` columns).

### 11.3 Environment Variables
- **No new AI keys required:** Reuses existing `GROQ_API_KEY`, `GEMINI_API_KEY`, and `OPENROUTER_API_KEY`.
- **Supabase Storage:** Reuses existing `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.

---

## 12. Testing Strategy

### 12.1 Unit Tests
- File validation: reject non-PDF MIME types, files `> 5MB`, and spoofed extensions failing `%PDF-` magic-byte check.
- PDF text extraction: verify clean extraction on sample PDFs and error handling on corrupted/empty buffers.
- AI response validation: test valid JSON, partial fields, normalized skills, and rejection of malformed JSON.
- Authorization checks: verify ownership guard rejects mismatched `user_id`.

### 12.2 Integration Tests
- End-to-end `upload → parse → auto-fill` workflow with mocked AI/storage layers.
- Error propagation: invalid PDF, AI provider failure/fallback, and `parsing_status = 'failed'` persistence.
- User isolation (RLS): confirm User A cannot list, fetch, or parse User B's `cv_uploads` records.

### 12.3 Manual Tests
- Upload 5–10 real CVs (single-column, multi-column, fresh grad, experienced engineer).
- Inspect AI extraction accuracy and skill normalization quality.
- Test edge cases: scanned image-only PDFs, oversized files (`> 5MB`), and renamed `.txt` files.
- Verify multi-user RLS isolation directly in Supabase.

---

## 13. Future Enhancements (Out of Scope for Now)

- **Virus Scanning:** Integrate ClamAV or a cloud scanning webhook prior to storing/parsing uploaded PDFs.
- **OCR Support:** Add `Tesseract.js` (or vision-model fallback) for scanned, image-based PDFs.
- **Multiple CV Versions:** Allow job seekers to store and label multiple tailored resumes (e.g., Frontend vs. Full Stack).
- **CV Version Comparison:** Diff extracted skills/experience across uploaded resume versions.
- **AI CV Improvement Suggestions:** Provide actionable feedback on missing keywords or formatting gaps for target roles.
- **Export:** Allow exporting normalized parsed data to JSON or a standardized ATS-friendly PDF.
