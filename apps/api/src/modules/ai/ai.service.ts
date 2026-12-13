import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface AiGenerateInput {
  prompt: string;
  temperature?: number;
  maxTokens?: number;
  responseFormat?: 'json';
}

const DEFAULT_OPENROUTER_MODEL = 'google/gemma-4-31b-it:free';
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-20b';
const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly groqKey: string | undefined;
  private readonly geminiKey: string | undefined;
  private readonly openRouterKey: string | undefined;
  private readonly groqModel: string;
  private readonly geminiModel: string;
  private readonly openRouterModel: string;

  constructor(configService: ConfigService) {
    this.groqKey = configService.get<string>('GROQ_API_KEY');
    this.geminiKey = configService.get<string>('GEMINI_API_KEY');
    this.openRouterKey = configService.get<string>('OPENROUTER_API_KEY');
    this.groqModel =
      configService.get<string>('GROQ_MODEL') ?? DEFAULT_GROQ_MODEL;
    this.geminiModel =
      configService.get<string>('GEMINI_MODEL') ?? DEFAULT_GEMINI_MODEL;
    this.openRouterModel =
      configService.get<string>('OPENROUTER_MODEL') ?? DEFAULT_OPENROUTER_MODEL;
  }

  /** Pure inference: prompt in, generated text out; no billing or usage writes. */
  async generate(input: AiGenerateInput): Promise<string> {
    const errors: string[] = [];

    if (this.groqKey) {
      try {
        return await this.callOpenAiCompatible(
          'https://api.groq.com/openai/v1/chat/completions',
          this.groqKey,
          this.groqModel,
          input,
        );
      } catch (error) {
        errors.push(`Groq: ${this.errorMessage(error)}`);
        this.logger.warn('Groq inference failed; trying Gemini.');
      }
    }

    if (this.geminiKey) {
      try {
        return await this.callGemini(input);
      } catch (error) {
        errors.push(`Gemini: ${this.errorMessage(error)}`);
        this.logger.warn('Gemini inference failed; trying OpenRouter.');
      }
    }

    if (this.openRouterKey) {
      try {
        return await this.callOpenAiCompatible(
          'https://openrouter.ai/api/v1/chat/completions',
          this.openRouterKey,
          this.openRouterModel,
          input,
        );
      } catch (error) {
        errors.push(`OpenRouter: ${this.errorMessage(error)}`);
      }
    }

    this.logger.error(
      `All CV inference providers failed (${errors.join('; ') || 'no provider keys configured'}).`,
    );
    throw new ServiceUnavailableException('CV inference is unavailable.');
  }

  private async callOpenAiCompatible(
    endpoint: string,
    apiKey: string,
    model: string,
    input: AiGenerateInput,
  ): Promise<string> {
    this.logger.log(
      `[AI] Trying ${endpoint.includes('openrouter') ? 'OpenRouter' : 'Groq'} with model: ${model}`,
    );
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: input.temperature ?? 0.1,
        max_tokens: input.maxTokens ?? 2000,
        ...(input.responseFormat === 'json'
          ? { response_format: { type: 'json_object' } }
          : {}),
        messages: [
          {
            role: 'system',
            content:
              'Return only the requested result. Follow the requested output format exactly.',
          },
          { role: 'user', content: input.prompt },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(
        `HTTP ${response.status}: ${(await response.text()).slice(0, 200)}`,
      );
    }

    const result = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const text = result.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error('Provider returned an empty response');
    return text;
  }

  private async callGemini(input: AiGenerateInput): Promise<string> {
    this.logger.log(`[AI] Trying Gemini with model: ${this.geminiModel}`);
    const url = new URL(
      `https://generativelanguage.googleapis.com/v1beta/models/${this.geminiModel}:generateContent`,
    );
    url.searchParams.set('key', this.geminiKey!);

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: input.prompt }] }],
        generationConfig: {
          temperature: input.temperature ?? 0.1,
          maxOutputTokens: input.maxTokens ?? 2000,
          ...(input.responseFormat === 'json'
            ? { responseMimeType: 'application/json' }
            : {}),
        },
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      this.logger.warn(
        `Gemini request failed: HTTP ${response.status} ${response.statusText}; response: ${errorBody}`,
      );
      throw new Error(`HTTP ${response.status}: ${errorBody}`);
    }

    const result = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = result.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) throw new Error('Provider returned an empty response');
    return text;
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
