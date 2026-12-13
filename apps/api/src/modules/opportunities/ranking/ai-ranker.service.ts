import { Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';
import type {
  NormalizedOpportunity,
  UserRankingProfile,
  RankedOpportunity,
} from '@outsauce/shared';

const aiScoreItemSchema = z.object({
  id: z.string(),
  score: z.number(),
  reasons: z
    .array(
      z.object({
        field: z.string(),
        detail: z.string(),
        weight: z.number().optional().default(0),
      }),
    )
    .default([]),
});

const aiResponseSchema = z.array(aiScoreItemSchema);

type AiScoreItem = z.infer<typeof aiScoreItemSchema>;

const MODEL_OPENROUTER_PRIMARY = 'google/gemma-4-31b-it:free';
const MODEL_GEMINI = 'gemini-3.8-flash';
const MODEL_OPENROUTER_SECONDARY = 'meta-llama/llama-3.3-70b-instruct:free';

@Injectable()
export class AiRankerService {
  private readonly logger = new Logger(AiRankerService.name);

  private readonly geminiKey = process.env.GEMINI_API_KEY;
  private readonly openRouterKey = process.env.OPENROUTER_API_KEY;

  private readonly batchSize = 5;
  private readonly interBatchDelayMs = 1000;
  private readonly cacheTtlMs = 10 * 60 * 1000;
  private readonly cooldownDurationMs = 5 * 60 * 1000;
  private readonly scoreCache = new Map<
    string,
    { expiresAt: number; results: RankedOpportunity[] }
  >();
  private cooldownUntil = 0;

  async scoreBatch(
    profile: UserRankingProfile,
    opportunities: NormalizedOpportunity[],
  ): Promise<RankedOpportunity[]> {
    if (!opportunities.length) return [];

    if (opportunities.length > 20) {
      this.logger.warn(
        `[AI] Batch size ${opportunities.length} exceeds limit of 20; skipping AI and using rule-based scores.`,
      );
      return [];
    }

    if (Date.now() < this.cooldownUntil) {
      this.logger.log('[AI] In cooldown, using rule-based scores');
      return [];
    }

    const candidates = opportunities;
    const cacheKey = this.buildCacheKey(profile, candidates);
    const cached = this.scoreCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.results;
    }

    const results: RankedOpportunity[] = [];
    for (let i = 0; i < candidates.length; i += this.batchSize) {
      const batch = candidates.slice(i, i + this.batchSize);
      const batchResults = await this.processSingleBatch(profile, batch);
      if (batchResults.length === 0) break;
      results.push(...batchResults);
      if (i + this.batchSize < candidates.length) {
        await new Promise((r) => setTimeout(r, this.interBatchDelayMs));
      }
    }

    if (results.length > 0) {
      this.scoreCache.set(cacheKey, {
        expiresAt: Date.now() + this.cacheTtlMs,
        results,
      });
    }

    return results;
  }

  private buildCacheKey(
    profile: UserRankingProfile,
    candidates: NormalizedOpportunity[],
  ): string {
    return JSON.stringify({
      skills: profile.skills ?? [],
      targetRoles: profile.targetRoles ?? [],
      location: profile.location ?? null,
      ids: candidates.map((job) => job.externalId),
    });
  }

  private async processSingleBatch(
    profile: UserRankingProfile,
    batch: NormalizedOpportunity[],
  ): Promise<RankedOpportunity[]> {
    const prompt = this.buildPrompt(profile, batch);

    let responseText: string | undefined;
    let modelVersion: string | undefined;
    const providerErrors: string[] = [];

    // 1. OpenRouter's currently available free Google model.
    try {
      responseText = await this.callOpenRouter(prompt, MODEL_OPENROUTER_PRIMARY);
      modelVersion = `openrouter/${MODEL_OPENROUTER_PRIMARY}`;
    } catch (e) {
      providerErrors.push(`OpenRouter primary: ${this.errorMessage(e)}`);
    }

    // 2. Direct Gemini API.
    if (!responseText) {
      try {
        responseText = await this.callGemini(prompt);
        modelVersion = `gemini/${MODEL_GEMINI}`;
      } catch (error) {
        providerErrors.push(`Gemini: ${this.errorMessage(error)}`);
      }
    }

    // 3. OpenRouter's free Llama fallback.
    if (!responseText) {
      try {
        responseText = await this.callOpenRouter(prompt, MODEL_OPENROUTER_SECONDARY);
        modelVersion = `openrouter/${MODEL_OPENROUTER_SECONDARY}`;
      } catch (error) {
        providerErrors.push(`OpenRouter secondary: ${this.errorMessage(error)}`);
      }
    }

    if (!responseText || !modelVersion) {
      this.cooldownUntil = Date.now() + this.cooldownDurationMs;
      this.logger.warn(
        `[AI] All providers failed. Cooldown 5min. Reason: ${providerErrors.join('; ')}`,
      );
      return [];
    }

    return this.parseAiResponse(responseText, batch, modelVersion);
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }

  private buildPrompt(
    profile: UserRankingProfile,
    batch: NormalizedOpportunity[],
  ): string {
    const jobs = batch.map((j) => ({
      id: j.externalId,
      title: j.title,
      company: j.companyName,
      location: j.location,
      remoteRegions: j.remoteRegions,
      categories: j.categories,
      seniority: j.seniority,
      salary:
        j.salaryMin != null || j.salaryMax != null
          ? `${j.salaryCurrency ?? ''} ${j.salaryMin ?? '?'} - ${
              j.salaryMax ?? '?'
            } ${j.salaryPeriod}`
          : null,
      description: (j.descriptionExcerpt ?? '').slice(0, 400) || null,
      publishedAt: j.publishedAt,
    }));

    return `You are an expert technical recruiter. Score how well each job matches the user's profile.

USER PROFILE:
- Skills: ${profile.skills?.join(', ') || 'None specified'}
- Target Roles: ${profile.targetRoles?.join(', ') || 'Any'}
- Location: ${profile.location || 'Any'}
- Bio: ${profile.bio?.slice(0, 200) || 'None'}

JOBS:
${JSON.stringify(jobs, null, 2)}

Scoring rubric (total 0-100):
- Skills match: 0-40
- Role/title match: 0-20
- Location eligibility: 0-20
- Seniority fit: 0-10
- Freshness: 0-10

Return format exactly like this as a JSON object:
{ "results": [{"id": "<job id from JOBS>", "score": <0-100>, "reasons": [{"field": "skills", "detail": "why", "weight": <0-40>}]}] }`;
  }

  private parseAiResponse(
    responseText: string,
    batch: NormalizedOpportunity[],
    modelVersion: string,
  ): RankedOpportunity[] {
    const cleanJson = responseText
      .replace(/```json/gi, '')
      .replace(/```/g, '')
      .trim();

    let parsed: unknown;
    try {
      parsed = JSON.parse(cleanJson);
    } catch (err) {
      this.logger.error(
        `Failed to parse AI JSON from ${modelVersion}: ${(err as Error).message}`,
      );
      return [];
    }

    let dataToValidate = parsed;
    if (!Array.isArray(parsed) && typeof parsed === 'object' && parsed !== null) {
      const possibleArray = Object.values(parsed).find((val) => Array.isArray(val));
      if (possibleArray) {
        dataToValidate = possibleArray;
      }
    }

    if (Array.isArray(dataToValidate)) {
      dataToValidate = dataToValidate.filter(
        (item) => item && typeof item === 'object' && 'id' in item && 'score' in item,
      );
    }

    const validated = aiResponseSchema.safeParse(dataToValidate);
    if (!validated.success) {
      this.logger.error(
        `AI response failed schema validation from ${modelVersion}: ` +
          JSON.stringify(validated.error.issues),
      );
      return [];
    }

    const validIds = new Set(batch.map((j) => j.externalId));
    const scored = validated.data
      .filter((item: AiScoreItem) => validIds.has(item.id))
      .map<RankedOpportunity>((item) => ({
        opportunityId: item.id,
        score: Math.max(0, Math.min(item.score, 100)),
        reasons: item.reasons,
        method: 'ai',
        modelVersion,
        scoredAt: new Date().toISOString(),
      }));

    if (scored.length < batch.length) {
      this.logger.warn(
        `AI returned ${scored.length} scores for ${batch.length} jobs; unmatched jobs will use baseline scores.`,
      );
    }

    return scored;
  }

  // ---------- providers ----------

  private async callGemini(prompt: string): Promise<string> {
    if (!this.geminiKey) throw new Error('GEMINI_API_KEY is not set');
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_GEMINI}:generateContent?key=${this.geminiKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    });
    if (!res.ok) throw await this.httpError('gemini', res);
    const data = (await res.json()) as {
      candidates: Array<{ content: { parts: Array<{ text: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Empty response from gemini');
    return text;
  }

  private async callOpenRouter(prompt: string, modelName: string): Promise<string> {
    if (!this.openRouterKey) throw new Error('OPENROUTER_API_KEY is not set');
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.openRouterKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: modelName,
        messages: [
          { 
            role: 'system', 
            content: 'You are a strict JSON API. Output valid JSON matching the requested schema exactly. No markdown, no explanations.' 
          },
          { role: 'user', content: prompt }
        ],
        temperature: 0.1,
      }),
    });
    if (!res.ok) throw await this.httpError('openrouter', res);
    const data = (await res.json()) as {
      choices: Array<{ message: { content: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error('Empty response from openrouter');
    return content;
  }

  private async httpError(
    provider: string,
    res: Response,
  ): Promise<Error & { status: number; retryAfterMs?: number }> {
    const body = await res.text().catch(() => '');
    const retryAfter = res.headers.get('retry-after');
    const err = new Error(
      `${provider} HTTP ${res.status}: ${body.slice(0, 200)}`,
    ) as Error & { status: number; retryAfterMs?: number };
    err.status = res.status;
    if (retryAfter) {
      const seconds = parseInt(retryAfter, 10);
      if (!Number.isNaN(seconds)) err.retryAfterMs = seconds * 1000;
    }
    return err;
  }
}
