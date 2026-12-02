import { ConfigService } from '@nestjs/config';
import { ServiceUnavailableException } from '@nestjs/common';
import { AiService } from './ai.service';

describe('AiService', () => {
  const requestUrl = (input: RequestInfo | URL) => {
    if (typeof input === 'string') return input;
    if (input instanceof URL) return input.href;
    return input.url;
  };

  const jsonResponse = (text: string) =>
    new Response(
      JSON.stringify({ choices: [{ message: { content: text } }] }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      },
    );

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('falls back from Groq to Gemini and returns text without persistence side effects', async () => {
    const config = {
      GROQ_API_KEY: 'groq-test-key',
      GEMINI_API_KEY: 'gemini-test-key',
      OPENROUTER_API_KEY: 'openrouter-test-key',
    };
    const service = new AiService({
      get: (key: string) => config[key as keyof typeof config],
    } as ConfigService);
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(new Response('unavailable', { status: 503 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: '{"skills":[]}' }] } }],
          }),
          { status: 200 },
        ),
      );

    await expect(
      service.generate({ prompt: 'Extract CV', responseFormat: 'json' }),
    ).resolves.toBe('{"skills":[]}');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(requestUrl(fetchMock.mock.calls[0][0])).toContain('api.groq.com');
    expect(requestUrl(fetchMock.mock.calls[1][0])).toContain(
      'generativelanguage.googleapis.com',
    );
  });

  it('uses OpenRouter after Gemini fails and requests JSON output', async () => {
    const config = {
      GEMINI_API_KEY: 'gemini-test-key',
      OPENROUTER_API_KEY: 'openrouter-test-key',
      OPENROUTER_MODEL: 'nvidia/nemotron-3-ultra-550b-a55b:free',
    };
    const service = new AiService({
      get: (key: string) => config[key as keyof typeof config],
    } as ConfigService);
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(new Response('unavailable', { status: 503 }))
      .mockResolvedValueOnce(jsonResponse('{"summary":null}'));

    await expect(
      service.generate({ prompt: 'Extract CV', responseFormat: 'json' }),
    ).resolves.toBe('{"summary":null}');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(requestUrl(fetchMock.mock.calls[1][0])).toContain('openrouter.ai');
    expect(
      JSON.parse(fetchMock.mock.calls[1][1]?.body as string),
    ).toMatchObject({
      model: config.OPENROUTER_MODEL,
      response_format: { type: 'json_object' },
    });
  });

  it('fails with 503 when no providers are configured', async () => {
    const service = new AiService({ get: () => undefined } as ConfigService);
    await expect(
      service.generate({ prompt: 'Extract CV' }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
