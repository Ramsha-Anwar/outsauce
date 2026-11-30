import { Injectable, Logger } from '@nestjs/common';
import { NormalizedOpportunity, UserRankingProfile, RankedOpportunity } from '@outsauce/shared';

@Injectable()
export class AiRankerService {
  private readonly logger = new Logger(AiRankerService.name);

  private readonly cerebrasKey = process.env.CEREBRAS_API_KEY;
  private readonly groqKey = process.env.GROQ_API_KEY;
  private readonly geminiKey = process.env.GEMINI_API_KEY;

  async scoreBatch(profile: UserRankingProfile, opportunities: NormalizedOpportunity[]): Promise<RankedOpportunity[]> {
    const results: RankedOpportunity[] = [];
    for (let i = 0; i < opportunities.length; i += 5) {
      const batch = opportunities.slice(i, i + 5);
      const batchResults = await this.processSingleBatch(profile, batch);
      results.push(...batchResults);
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    return results;
  }

  private async processSingleBatch(profile: UserRankingProfile, batch: NormalizedOpportunity[]): Promise<RankedOpportunity[]> {
    const prompt = this.buildPrompt(profile, batch);
    let aiResponseText = '';

    try {
      aiResponseText = await this.callCerebras(prompt);
    } catch (e) {
      this.logger.warn(`Cerebras failed, trying Groq...`);
      try {
        aiResponseText = await this.callGroq(prompt);
      } catch (e2) {
        this.logger.warn(`Groq failed, trying Gemini...`);
        try {
          aiResponseText = await this.callGemini(prompt);
        } catch (e3) {
          return this.fallbackResponse(batch);
        }
      }
    }

    return this.parseAiResponse(aiResponseText, batch);
  }

  private buildPrompt(profile: UserRankingProfile, batch: NormalizedOpportunity[]): string {
    return `
You are an expert technical recruiter. Score how well the following job opportunities match the user's profile.
Return ONLY a JSON array of objects. Do not include markdown formatting or extra text.

USER PROFILE:
- Skills: ${profile.skills?.join(', ') || 'None'}
- Target Roles: ${profile.targetRoles?.join(', ') || 'Any'}
- Location: ${profile.location || 'Any'}

JOBS TO SCORE:
${JSON.stringify(batch.map(j => ({ id: j.externalId, title: j.title, location: j.location })), null, 2)}

Return JSON format exactly like this:
[
  {
    "id": "job_external_id",
    "score": 85,
    "reasons": [
      { "field": "skills", "detail": "Strong match on React", "weight": 40 }
    ]
  }
]
`;
  }

  private parseAiResponse(responseText: string, batch: NormalizedOpportunity[]): RankedOpportunity[] {
    try {
      const cleanJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanJson);
      return parsed.map((item: any) => ({
        opportunityId: item.id,
        score: Math.min(Math.max(item.score || 0, 0), 100),
        reasons: item.reasons || [],
        method: 'ai' as const,
        modelVersion: 'gpt-oss-120b',
        scoredAt: new Date().toISOString(),
      }));
    } catch (error) {
      this.logger.error(`Failed to parse AI JSON`);
      return this.fallbackResponse(batch);
    }
  }

  private fallbackResponse(batch: NormalizedOpportunity[]): RankedOpportunity[] {
    return batch.map(job => ({
      opportunityId: job.externalId,
      score: 50,
      reasons: [{ field: 'error', detail: 'AI failed', weight: 0 }],
      method: 'fallback' as const,
      modelVersion: 'error',
      scoredAt: new Date().toISOString()
    }));
  }

  private async callCerebras(prompt: string): Promise<string> {
    if (!this.cerebrasKey) throw new Error('No Cerebras Key');
    const res = await fetch('https://api.cerebras.ai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${this.cerebrasKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'gpt-oss-120b', messages: [{ role: 'user', content: prompt }], temperature: 0.1 }),
    });
    if (!res.ok) throw new Error(await res.text());
    const data = await res.json();
    return data.choices[0].message.content;
  }

  private async callGroq(prompt: string): Promise<string> {
    if (!this.groqKey) throw new Error('No Groq Key');
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${this.groqKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'openai/gpt-oss-120b', messages: [{ role: 'user', content: prompt }], temperature: 0.1 }),
    });
    if (!res.ok) throw new Error(await res.text());
    const data = await res.json();
    return data.choices[0].message.content;
  }

  private async callGemini(prompt: string): Promise<string> {
    if (!this.geminiKey) throw new Error('No Gemini Key');
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${this.geminiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.1 } }),
    });
    if (!res.ok) throw new Error(await res.text());
    const data = await res.json();
    return data.candidates[0].content.parts[0].text;
  }
}