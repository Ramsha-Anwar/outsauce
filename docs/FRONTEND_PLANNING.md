# Frontend Planning — Employer Side & CV Parsing UI

- **Project:** Outsauce (Two-Sided AI Marketplace)
- **Scope:** Frontend UI for Employer Side (CV Upload, Profile Auto-Fill, Candidate Search, Notifications)
- **Reference:** [`docs/EMPLOYER_SIDE_ROADMAP.md`](./EMPLOYER_SIDE_ROADMAP.md) (Day 3–4 tasks) & [`docs/CV_PARSING_DESIGN.md`](./CV_PARSING_DESIGN.md)
- **Existing UI Stack:** Next.js 16 / React 19 / App Router / shadcn/ui / Tailwind CSS
- **Design System:** Follow existing primitives in `apps/web/src/components/ui/`
- **Cost Constraint:** `$0` — no paid UI libraries or services
- **Status:** Approved planning reference; CV upload/profile review, employer candidate search, and employer job posting/management are implemented. Actual routes/components are summarized in `PROJECT_KNOWLEDGE.md`. Manual Supabase Cloud E2E remains pending.
- **Timeline:** 2 days (Day 3–4 of Employer Side roadmap)

---

## 1. Component Inventory

### 1.1 CV Upload Component
**File:** `apps/web/src/components/cv/cv-upload.tsx`

**Requirements:**
- Drag & drop zone OR file picker button
- Accept only PDF files (`application/pdf` / `.pdf`)
- Max file size: `5MB`
- Show file name, size, and upload progress (`0–100%`)
- Validate file type and size on client-side before upload
- Show error states: invalid file type, file too large, upload failed
- Success state: show `"Upload complete"` with option to parse CV
- Responsive: works on mobile (file picker) and desktop (drag & drop)
- Accessibility: keyboard navigable (`Enter`/`Space` to open file dialog), ARIA labels

**UI States:**
```text
Idle:      "Drag & drop your CV here or click to browse"
Uploading: Progress bar (0-100%)
Success:   "Upload complete! Click 'Parse CV' to extract data"
Error:     "Invalid file type. Please upload a PDF."
Error:     "File too large. Maximum size is 5MB."
Error:     "Upload failed. Please try again."
```

**Integration:**
- Calls `POST /api/cv/upload` with `multipart/form-data`
- Receives `uploadId` on success
- Stores `uploadId` in component state
- Renders `CvParseButton` ("Parse CV") after successful upload

---

### 1.2 CV Parse Button Component
**File:** `apps/web/src/components/cv/cv-parse-button.tsx`

**Requirements:**
- Button label: `"Parse CV with AI"`
- Disabled until CV is uploaded (`!uploadId`)
- Shows loading state during parsing (spinner + `"Extracting data..."`)
- Success: returns parsed data to the dashboard upload dialog for review
- Error: shows error message with retry option

**UI States:**
```text
Idle:    "Parse CV with AI" (enabled)
Parsing: Spinner + "Extracting data..." (disabled)
Success: "Data extracted! Redirecting..." (disabled)
Error:   "Parsing failed. Please try again." (enabled)
```

**Integration:**
- Calls `POST /api/cv/parse` with `{ uploadId }`
- Receives `parsedData` on success
- Keeps `parsedData` in the dashboard flow and renders the profile review component in the upload dialog

---

### 1.3 Profile Auto-Fill Component
**File:** `apps/web/src/components/profile/profile-auto-fill.tsx`

**Requirements:**
- Receives `parsedData` from CV parsing
- Displays extracted `skills`, `experience`, and `education` in an editable form
- Each item has a `"Remove"` button so the user can delete incorrect extractions
- `"+ Add Skill"`, `"+ Add Experience"`, and `"+ Add Education"` buttons
- `"Save Profile"` button to persist changes
- `"Skip"` button to ignore parsed data and proceed without overwriting
- Shows confidence indicator (when AI provides confidence scores)

**UI Layout:**
```text
Skills:
  [React] [x]  [Node.js] [x]  [TypeScript] [x]  [+ Add Skill]

Experience:
  ┌─────────────────────────────────────────┐
  │ Software Engineer at Tech Corp          │
  │ Duration: 2 years                       │
  │ Description: Built full-stack apps      │
  │ [Remove]                                │
  └─────────────────────────────────────────┘
  [+ Add Experience]

Education:
  ┌─────────────────────────────────────────┐
  │ BS Computer Science                     │
  │ FAST University, 2020                   │
  │ [Remove]                                │
  └─────────────────────────────────────────┘
  [+ Add Education]

[Save Profile]  [Skip]
```

**Integration:**
- Calls `PATCH /api/auth/profile` with updated profile data
- Updates `extracted_skills`, `extracted_experience`, and `extracted_education` fields
- Redirects to `/dashboard` on success

---

### 1.4 Employer Dashboard Component
**File:** `apps/web/src/app/employer/dashboard/page.tsx`

**Requirements:**
- Search bar: `"Search for candidates (e.g., React Developer, Lahore)"`
- Filters: skills, location, experience level, work mode (`remote` / `onsite` / `hybrid`)
- Results grid: responsive `CandidateCard` grid with match scores
- Pagination: `"Load More"` button (or infinite scroll)
- Empty state: `"No candidates found. Try different keywords."`
- Loading state: skeleton cards

**UI Layout:**
```text
┌─────────────────────────────────────────────────┐
│ 🔍 Search for candidates                        │
│ [________________________________]  [Search]    │
│                                                 │
│ Filters:                                        │
│ Skills: [React] [Node.js] [+ Add]              │
│ Location: [Lahore ▼]                           │
│ Work Mode: [Remote ▼]                          │
│                                                 │
├─────────────────────────────────────────────────┤
│ Found 15 candidates                             │
│                                                 │
│ ┌──────────┐  ┌──────────┐  ┌──────────┐      │
│ │ Avatar   │  │ Avatar   │  │ Avatar   │      │
│ │ Name     │  │ Name     │  │ Name     │      │
│ │ 95% Match│  │ 88% Match│  │ 82% Match│      │
│ │ Skills:  │  │ Skills:  │  │ Skills:  │      │
│ │ React    │  │ Node.js  │  │ Python   │      │
│ │ Node.js  │  │ Express  │  │ Django   │      │
│ │          │  │          │  │          │      │
│ │ [View]   │  │ [View]   │  │ [View]   │      │
│ └──────────┘  └──────────┘  └──────────┘      │
│                                                 │
│ [Load More]                                     │
└─────────────────────────────────────────────────┘
```

**Integration:**
- Calls `GET /api/employers/search-candidates` with search query and active filters
- Receives ranked candidates with evidence-based match scores
- Renders `CandidateCard` grid and `CandidateDetailModal`

---

### 1.5 Candidate Card Component
**File:** `apps/web/src/components/employer/candidate-card.tsx`

**Requirements:**
- Avatar (or user initials fallback if no avatar)
- Candidate name
- Match score (`0–100%`) with color-coded badge: green (`>80%`), yellow (`60–80%`), red (`<60%`)
- Top 3 skills
- Location
- Experience level
- `"View Profile"` button
- Hover effect: reveals quick preview details (email, LinkedIn when discoverable)

**UI Layout:**
```text
┌─────────────────────────────┐
│      [Avatar/Initials]      │
│                             │
│      Ahmed Khan             │
│      95% Match 🟢           │
│                             │
│      Skills:                │
│      • React                │
│      • Node.js              │
│      • TypeScript           │
│                             │
│      📍 Lahore, Pakistan    │
│      💼 3 years experience  │
│                             │
│      [View Profile]         │
└─────────────────────────────┘
```

**Integration:**
- Receives candidate summary object as props
- `"View Profile"` opens `CandidateDetailModal` (or navigates to `/employer/candidates/[id]`)

---

### 1.6 Candidate Detail Modal
**File:** `apps/web/src/components/employer/candidate-detail-modal.tsx`

**Requirements:**
- Full candidate profile view
- Contact info: email and LinkedIn (only when `is_discoverable = true`)
- Full skills list
- Experience timeline
- Education history
- Match reasons (evidence-based explanation of why the candidate matches)
- `"Contact via Email"` (`mailto:`) and `"View LinkedIn"` buttons
- `"Close"` button (and `Escape` key dismissal)

**UI Layout:**
```text
┌─────────────────────────────────────────┐
│  [Avatar]  Ahmed Khan                   │
│            95% Match 🟢                 │
│                                         │
│  📧 ahmed@example.com                   │
│  💼 linkedin.com/in/ahmedkhan           │
│                                         │
│  📍 Lahore, Pakistan                    │
│  💼 3 years experience                  │
│                                         │
│  Skills:                                │
│  React, Node.js, TypeScript, PostgreSQL │
│                                         │
│  Experience:                            │
│  • Software Engineer at Tech Corp (2y)  │
│  • Junior Developer at Startup (1y)     │
│                                         │
│  Education:                             │
│  • BS Computer Science, FAST (2020)     │
│                                         │
│  Why this candidate matches:            │
│  • Has React experience (required)      │
│  • Located in Lahore (preferred)        │
│  • 3+ years experience (meets minimum)  │
│                                         │
│  [Contact via Email]  [View LinkedIn]   │
│                              [Close]    │
└─────────────────────────────────────────┘
```

**Integration:**
- Calls `GET /api/employers/candidates/[id]` for full profile details
- Receives candidate profile and match reasons
- Contact buttons open external `mailto:` or LinkedIn URLs in a safe new tab

---

### 1.7 Notification Bell Update
**File:** `apps/web/src/components/notifications/notification-bell.tsx`

**Requirements:**
- Show unread count badge
- Dropdown displays the last 10 notifications
- Filter out user-to-user notifications (only display system notifications)
- Supported types: `job_match`, `sync_complete`, `system_alert`
- Clicking a notification marks it as read and navigates to `action_url`
- `"Mark all as read"` button

**UI Layout:**
```text
┌─────────────────────────────┐
│ 🔔 Notifications (3)        │
├─────────────────────────────┤
│ 🟢 New job match: React Dev │
│    at Tech Corp             │
│    2 hours ago              │
│                             │
│ 🟢 Sync complete: 50 jobs   │
│    5 hours ago              │
│                             │
│ 🔵 System alert: Maintenance│
│    1 day ago                │
│                             │
│ [Mark all as read]          │
└─────────────────────────────┘
```

**Integration:**
- Calls `GET /api/notifications?types=job_match,sync_complete,system_alert`
- Calls `PATCH /api/notifications/[id]/mark-read` on item click
- Calls `POST /api/notifications/mark-all-read` on `"Mark all as read"`

---

## 2. Data Flow Diagram

```text
Job Seeker Flow:
─────────────────
1. User navigates to /dashboard
2. Clicks "Upload CV" button
3. CV Upload component appears
4. User drags & drops PDF (or clicks to browse)
5. Frontend validates file type and size (<= 5MB)
6. Calls POST /api/cv/upload
7. Receives uploadId
8. Shows "Parse CV" button
9. User clicks "Parse CV"
10. Calls POST /api/cv/parse
11. Receives parsedData
12. Returns parsedData to the dashboard upload dialog
13. Profile Auto-Fill component shows extracted data in that dialog
14. User reviews and edits data
15. User clicks "Save Profile"
16. Calls PATCH /api/auth/profile
17. Profile updated, redirect to /dashboard

Employer Flow:
──────────────
1. User with user_type='employer' navigates to /employer/dashboard
2. Enters search query (e.g., "React Developer, Lahore")
3. Adds filters (skills, location, experience level, work mode)
4. Clicks "Search"
5. Calls GET /api/employers/search-candidates
6. Receives ranked candidates with match scores
7. Displays candidate cards in responsive grid
8. User clicks "View Profile" on a card
9. Candidate Detail Modal opens (fetches GET /api/employers/candidates/[id])
10. Shows full profile, contact info, and match reasons
11. User clicks "Contact via Email" or "View LinkedIn"
12. Opens external link (mailto: or LinkedIn URL)
```

---

## 3. Component Hierarchy

```text
apps/web/src/
├── app/
│   ├── dashboard/
│   │   └── page.tsx (adds "Upload CV" trigger)
│   ├── profile/
│   │   └── edit/
│   │       └── page.tsx (renders Profile Auto-Fill component)
│   └── employer/
│       ├── dashboard/
│       │   └── page.tsx (Employer Dashboard)
│       └── candidates/
│           └── [id]/
│               └── page.tsx (optional: full-page candidate view)
├── components/
│   ├── cv/
│   │   ├── cv-upload.tsx
│   │   └── cv-parse-button.tsx
│   ├── profile/
│   │   └── profile-auto-fill.tsx
│   ├── employer/
│   │   ├── candidate-card.tsx
│   │   └── candidate-detail-modal.tsx
│   └── notifications/
│       └── notification-bell.tsx (updated)
```

---

## 4. State Management

### 4.1 CV Upload State
```typescript
interface CvUploadState {
  file: File | null;
  uploadId: string | null;
  uploadProgress: number; // 0-100
  status: 'idle' | 'uploading' | 'success' | 'error';
  error: string | null;
}
```

### 4.2 CV Parse State
```typescript
interface CvParseState {
  uploadId: string;
  parsedData: ParsedCvData | null;
  status: 'idle' | 'parsing' | 'success' | 'error';
  error: string | null;
}
```

### 4.3 Employer Search State
```typescript
interface EmployerSearchState {
  query: string;
  filters: {
    skills: string[];
    location: string;
    experienceLevel?: string;
    workMode: 'remote' | 'onsite' | 'hybrid';
  };
  candidates: Candidate[];
  totalCount: number;
  page: number;
  status: 'idle' | 'loading' | 'success' | 'error';
  error: string | null;
}
```

---

## 5. API Integration

### 5.1 CV Upload
```typescript
// apps/web/src/lib/api/cv.ts
export async function uploadCv(file: File): Promise<{ uploadId: string }> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch('/api/cv/upload', {
    method: 'POST',
    body: formData,
    headers: {
      'Authorization': `Bearer ${await getAccessToken()}`
    }
  });

  if (!response.ok) throw new Error('Upload failed');
  return response.json();
}
```

### 5.2 CV Parse
```typescript
export async function parseCv(uploadId: string): Promise<{ parsedData: ParsedCvData }> {
  const response = await fetch('/api/cv/parse', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${await getAccessToken()}`
    },
    body: JSON.stringify({ uploadId })
  });

  if (!response.ok) throw new Error('Parse failed');
  return response.json();
}
```

### 5.3 Employer Search
```typescript
export async function searchCandidates(
  query: string,
  filters: SearchFilters,
  page: number = 1
): Promise<{ candidates: Candidate[], totalCount: number }> {
  const params = new URLSearchParams({
    q: query,
    skills: filters.skills.join(','),
    location: filters.location,
    workMode: filters.workMode,
    page: page.toString()
  });

  const response = await fetch(`/api/employers/search-candidates?${params}`, {
    headers: {
      'Authorization': `Bearer ${await getAccessToken()}`
    }
  });

  if (!response.ok) throw new Error('Search failed');
  return response.json();
}
```

### 5.4 Candidate Detail & Notifications
- `GET /api/employers/candidates/[id]` — Fetch full candidate profile and match reasons for `CandidateDetailModal`.
- `PATCH /api/auth/profile` — Save edited `extracted_skills`, `extracted_experience`, and `extracted_education` from `ProfileAutoFill`.
- `GET /api/notifications?types=job_match,sync_complete,system_alert` — Fetch filtered system notifications.
- `PATCH /api/notifications/[id]/mark-read` — Mark a single notification as read.
- `POST /api/notifications/mark-all-read` — Mark all unread notifications as read.

---

## 6. Responsive Design

### 6.1 Breakpoints
- **Mobile (`< 640px`):** Single-column layout, file picker only (no drag & drop required).
- **Tablet (`640px – 1024px`):** 2-column candidate card grid, collapsible filter bar.
- **Desktop (`> 1024px`):** 3-column candidate card grid, full drag & drop upload zone.

### 6.2 Mobile Considerations
- **CV Upload:** Touch-friendly file picker button (`accept="application/pdf"`).
- **Candidate Cards:** Full-width single-column cards with clear touch targets.
- **Employer Dashboard:** Stacked filter controls above scrollable results.
- **Notification Bell:** Full-width / full-screen dropdown sheet on mobile viewports.

---

## 7. Accessibility (a11y)

### 7.1 Keyboard Navigation
- All interactive controls (dropzone trigger, parse button, remove chips, modal actions, notification items) are focusable via `Tab`.
- Logical DOM tab order throughout forms and cards.
- `Enter` / `Space` activates buttons and file picker.
- `Escape` closes `CandidateDetailModal` and `NotificationBell` dropdown.

### 7.2 ARIA Labels
- CV Upload: `aria-label="Upload your CV PDF"`
- Parse Button: `aria-label="Parse CV with AI"`
- Candidate Card: `aria-label="View profile of [Name]"`
- Notification Bell: `aria-label="Notifications ([count] unread)"`

### 7.3 Screen Reader Support
- Use `aria-live="polite"` regions to announce upload progress, parsing completion, and search result counts.
- Use `role="alert"` for inline validation and API error messages.

---

## 8. Error Handling

### 8.1 Network Errors
- Display toast notification: `"Network error. Please check your connection."`
- Provide a `"Retry"` button for failed upload, parse, or search requests.

### 8.2 Validation Errors
- Render inline error messages directly below form fields or the upload zone.
- Highlight invalid inputs with destructive border styling.
- Clear, actionable messages (e.g., `"Invalid file type. Please upload a PDF."`, `"File too large. Maximum size is 5MB."`).

### 8.3 API Errors
- Parse structured error messages from backend responses and display user-friendly copy.
- Log full diagnostic details to console in development.
- Always offer a retry or manual-entry fallback so users are never blocked.

---

## 9. Loading States

### 9.1 Skeleton Screens
- **Candidate Cards:** Render skeleton card placeholders matching card dimensions while search results load.
- **Profile Auto-Fill:** Render skeleton form rows while CV extraction is running.

### 9.2 Progress Indicators
- **CV Upload:** Determinate progress bar (`0–100%`) using `apps/web/src/components/ui/progress.tsx`.
- **CV Parse:** Disabled button with spinner and `"Extracting data..."` label.
- **Employer Search:** Inline spinner inside the `"Search"` button while fetching results.

---

## 10. FYP Viva Demo Script

### Demo Flow
1. **Job Seeker Uploads CV:**
   - Navigate to `/dashboard` and click `"Upload CV"`.
   - Drag & drop a sample PDF resume and show the upload progress bar (`0–100%`).
   - Click `"Parse CV with AI"` and show the `"Extracting data..."` state.
   - Review the extracted `skills`, `experience`, and `education` in the editable `ProfileAutoFill` form.
   - Edit/remove a field and click `"Save Profile"`.
2. **Employer Searches Candidates:**
   - Log in as an employer (`user_type = 'employer'`) and navigate to `/employer/dashboard`.
   - Enter search query: `"React Developer, Lahore"`.
   - Apply filters: `skills = [React, Node.js]`, `workMode = remote`.
   - Click `"Search"` and show ranked `CandidateCard` results with color-coded match scores.
   - Click `"View Profile"` on the top candidate to open `CandidateDetailModal` with full profile, contact info, and evidence-based match reasons.
   - Click `"Contact via Email"` to demonstrate `mailto:` handoff.

### Viva Story
> *"This is the Two-Sided AI Marketplace. Job seekers upload their CV, and AI parses it into structured data. Employers can then search for candidates using the same AI ranking infrastructure. Notice how the match scores are evidence-based, and the system reuses the same AI provider chain (`Groq → Gemini → OpenRouter`) for both sides."*

---

## 11. Dependencies & Prerequisites

### 11.1 Existing Components to Reuse
- `apps/web/src/components/ui/button.tsx`
- `apps/web/src/components/ui/card.tsx`
- `apps/web/src/components/ui/input.tsx`
- `apps/web/src/components/ui/progress.tsx`
- `apps/web/src/components/ui/badge.tsx`
- `apps/web/src/components/ui/dialog.tsx` (for `CandidateDetailModal`)
- `apps/web/src/components/ui/dropdown-menu.tsx` (for `NotificationBell`)

### 11.2 New Libraries (if needed)
- `react-dropzone` — drag & drop PDF upload handling (free, MIT)
- `react-hot-toast` (or existing toast primitive) — toast notifications

### 11.3 Environment Variables
- No new environment variables needed; reuses existing `NEXT_PUBLIC_API_URL` and Supabase client keys.

---

## 12. Testing Strategy

### 12.1 Component Tests
- **CV Upload:** Client-side PDF/size validation, progress state transitions, and error messages.
- **Profile Auto-Fill:** Rendering parsed fields, adding/removing items, and `"Save Profile"` / `"Skip"` actions.
- **Candidate Card:** Match score badge color thresholds (`>80%`, `60–80%`, `<60%`) and hover details.
- **Notification Bell:** Unread badge count, filtering to system types, and mark-as-read actions.

### 12.2 Integration Tests
- End-to-end `CV Upload → Parse → Auto-Fill` flow with mocked API responses.
- End-to-end `Employer Search → View Profile → Contact` flow.
- `Notification Bell → Mark as read` and `"Mark all as read"` flow.

### 12.3 Manual Tests
- Upload 5–10 real PDF resumes and verify extraction preview usability.
- Test responsive layouts across mobile (`<640px`), tablet (`640–1024px`), and desktop (`>1024px`).
- Test full keyboard-only navigation (`Tab`, `Enter`, `Space`, `Escape`).
- Verify screen reader announcements for upload progress and error alerts.

---

## 13. Estimated Timeline (2 Days)

### Day 3: CV Upload & Profile Auto-Fill
- **Morning:** Build `CvUpload` component (drag & drop, PDF/size validation, progress bar).
- **Afternoon:** Build `CvParseButton` and `ProfileAutoFill` editable form component.
- **Evening:** Integration testing for `Upload → Parse → Auto-Fill`.

### Day 4: Employer Dashboard & Candidate Search
- **Morning:** Build Employer Dashboard (`/employer/dashboard`) with search bar, filters, skeleton loading, and results grid.
- **Afternoon:** Build `CandidateCard` and `CandidateDetailModal`.
- **Evening:** Update `NotificationBell` (system-only filter) and run full end-to-end integration tests.
