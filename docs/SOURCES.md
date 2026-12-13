# Outsauce — Source Register

**Last reviewed:** 2026-11-26 (historical; recheck before deployment)
**Scope:** This file records access research, not a guarantee that each current adapter is approved for production use or remains free under current provider terms.

This register records source-access research and implementation notes. The adapters currently in code are listed in `PROJECT_KNOWLEDGE.md`; this document is not a substitute for rechecking current source terms, rate limits, or permissions before deployment.

---

## SOURCE-1: Himalayas Remote Jobs API — GO

| Field | Detail |
|---|---|
| **Source key** | `himalayas` |
| **Display label** | Himalayas (Remote Tech Jobs) |
| **Access method** | Public JSON HTTP API, no authentication |
| **Endpoint** | `GET https://himalayas.app/jobs/api/search?q={query}&page={N}` |
| **Browse feed** | `GET https://himalayas.app/jobs/api` (cursor pagination via `nextCursor`) |
| **Documentation** | Response includes an inline `comments` field describing pagination |
| **Verified** | 2026-11-26, HTTP 200, `Content-Type: application/json`, 4005 "react" jobs returned |
| **API key** | Not required |
| **Signup** | Not required |
| **Cost** | $0 — no paid tier for API access; no payment method on file |
| **Rate limits** | Documented: 20 results per search page. No explicit request rate documented; treat as best-effort and add a conservative client-side throttle (e.g., 1 request per 2 seconds) in the adapter. |
| **Pagination** | Search: `?page=1..N` with `offset`, `limit`, `totalCount`. Browse: `nextCursor` |
| **Allowed fields** | `title`, `excerpt`, `companyName`, `companySlug`, `companyLogo`, `employmentType`, `minSalary`, `maxSalary`, `salaryPeriod`, `currency`, `seniority[]`, `locationRestrictions[]`, `timezoneRestrictions[]`, `categories[]`, plus full listing URL constructed from `companySlug` and listing identifier |
| **Fields NOT present** | Explicit posting/expiry date; freshness must be derived from `updatedAt` (Unix seconds) and a re-fetch policy |
| **Attribution** | Required. Listings must link to the canonical Himalayas listing URL. Display "Powered by Himalayas" or similar attribution on source-filtered views. |
| **Retention** | Store normalized fields only. Do not store full `excerpt` content longer than needed to render the detail view; re-fetch on demand if the UI needs richer text. |
| **Sync frequency** | On-demand sync per user hunt. No scheduled background sync in this phase. |
| **Failure behavior** | Adapter returns a typed `SourceError` and the hunt is marked partial; previously stored opportunities remain visible with their last-observed freshness. |
| **Tech coverage** | Strong: software engineering, data, design, product categories |
| **Language** | English |
| **Decision** | **GO** — approved as the primary tech-focused source for PR-06 |

---

## SOURCE-2: SkillzDunya Jobs API — GO

| Field | Detail |
|---|---|
| **Source key** | `skillzdunya` |
| **Display label** | SkillzDunya (Pakistan Jobs) |
| **Access method** | Public JSON HTTP API, no authentication |
| **Endpoint** | `GET https://skillzdunya.com/api/v1/jobs?per_page={N}&city={city}` |
| **Verified** | 2026-11-26, HTTP 200, `Content-Type: application/json`, sample response contains full job objects |
| **API key** | Not required |
| **Signup** | Not required |
| **Cost** | $0 — free read-only API |
| **Rate limits** | Documented: 60 requests/minute per IP. Adapter must respect this with a token-bucket throttle. |
| **Pagination** | `per_page` parameter (max documented: 50). Follow-up requests use page-specific query parameters as documented by the source. |
| **Allowed fields** | `id`, `slug`, `title`, `url`, `organization.{title,slug,type}`, `organization_type`, `is_government`, `is_international`, `published_at`, `deadline`, `is_expired`, `total_vacancies`, `salary_range`, `education_required`, `experience_required`, `age_limit`, `gender`, `cities[]`, `qualifications[]`, `categories[]`, `apply_url`, `source_url`, `image` |
| **Fields with built-in freshness** | `published_at`, `deadline`, `is_expired` — use `deadline` + `is_expired` to drive `opportunity.status` (`open`, `stale`, `closed`) |
| **Fields with built-in provenance** | `url` (canonical SkillzDunya URL), `source_url` (upstream job board URL), `apply_url` (employer apply URL) — all three retained in the observation record |
| **Attribution** | Required. Link to the canonical SkillzDunya `url` field. |
| **Retention** | Store normalized fields + observation. `image` may be referenced by URL without storing the binary. |
| **Sync frequency** | On-demand sync per user hunt. No scheduled background sync in this phase. |
| **Failure behavior** | Typed `SourceError`; hunt marked partial; existing stored opportunities unaffected. |
| **Tech coverage** | Limited: mostly Pakistan government, university, and public-sector roles. Some private-sector and international listings are present. |
| **Language** | English (Pakistan) |
| **Decision** | **GO** — approved as the Pakistan-focused source for PR-06 |

---

## NOT USED (explicitly documented)

### Rozee.pk — NO-GO
- No official free public API. Third-party scrapers require Terms-of-Service risk not appropriate for an FYP.
- Do not integrate without an officially documented access grant.

### Mustakbil — NO-GO
- No official free public API. Same reasoning as Rozee.pk.

---

## Other adapters present in code

These adapters are implemented, but this register does not contain the same documented GO review for them as for Himalayas and SkillzDunya. Recheck provider terms, limits, attribution, and retention before enabling them in a deployed sync.

The following sources were reviewed but are not part of the initial PR-06 slice:

| Source | Register status |
|---|---|---|
| Remotive (`remotive.com/api/remote-jobs`) | Implemented; verify current access terms and request limits |
| Jobicy (`jobicy.com/api/v2/remote-jobs`) | Implemented; verify current access terms and request limits |
| RemoteOK | Implemented; verify current access terms, attribution, and request limits |
| Arbeitnow (`arbeitnow.com/api/job-board-api`) | Implemented; verify current access terms and request limits |

---

## Historical implementation notes

1. **Himalayas adapter** (primary, tech)
2. **SkillzDunya adapter** (Pakistan, second)
3. **Shared `OpportunitySourceAdapter` interface** — one implementation per source, identical normalization step after each
4. **Dedup key:** `(source_key, external_id)` primary; canonical URL hash fallback
5. Initial PR-06 sync was on-demand. Later project notes report scheduled sync through n8n; verify the deployed workflow before relying on it.

---

## Attestation

The endpoint, terms, rate limit, attribution, and retention details above were recorded in November 2026 and may have changed. Verify them with each provider before production use.
