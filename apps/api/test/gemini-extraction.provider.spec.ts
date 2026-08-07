import { ConfigService } from '@nestjs/config';
import { GenerateContentResponse } from '@google/genai';
import type { ExtractionInput } from '@price-flyers/contracts';
import { describe, expect, it, vi } from 'vitest';

import type { Environment } from '../src/config/environment';
import type { GeminiClientService } from '../src/extraction/gemini-client.service';
import { GeminiExtractionProvider } from '../src/extraction/gemini-extraction.provider';

const validResult = {
  schemaVersion: '1.0',
  document: {
    storeName: 'Mercado Exemplo',
    validFrom: '2026-08-07',
    validUntil: '2026-08-09',
    confidence: 0.99,
  },
  offers: [],
  warnings: [],
};

describe('GeminiExtractionProvider', () => {
  it('makes exactly one SDK request for multiple prepared media items', async () => {
    const sdkResponse = new GenerateContentResponse();
    sdkResponse.candidates = [
      {
        content: {
          role: 'model',
          parts: [{ text: JSON.stringify(validResult) }],
        },
      },
    ];
    sdkResponse.usageMetadata = {
      promptTokenCount: 100,
      candidatesTokenCount: 20,
      totalTokenCount: 120,
    };
    const generateContent = vi
      .fn<GeminiClientService['generateContent']>()
      .mockResolvedValue(sdkResponse);
    const client = { generateContent } as unknown as GeminiClientService;
    const values: Environment = {
      NODE_ENV: 'test',
      APP_ORIGIN: 'http://localhost:3000',
      API_PORT: 3001,
      DATABASE_URL: 'postgresql://unused',
      FILE_STORAGE_PATH: '/tmp/flyers',
      MAX_UPLOAD_MB: 20,
      MAX_PDF_PAGES: 10,
      EXTRACTION_PROVIDER: 'gemini',
      GEMINI_API_KEY: 'test-key',
      GEMINI_MODEL: 'gemini-3.5-flash-lite',
      EXTRACTION_TIMEOUT_MS: 120_000,
      EXTRACTION_MAX_MEDIA_BYTES: 12_000_000,
      CHEAP_THRESHOLD_PERCENT: 10,
      EXPENSIVE_THRESHOLD_PERCENT: 10,
      MIN_HISTORY_OBSERVATIONS: 6,
      HISTORY_WINDOW_DAYS: 90,
      SWAGGER_ENABLED: false,
    };
    const config = {
      get: (key: keyof Environment) => values[key],
    } as ConfigService<Environment, true>;
    const provider = new GeminiExtractionProvider(client, config);
    const media = ['page-1', 'page-2-crop-a', 'page-2-crop-b'].map(
      (mediaId, index) => ({
        mediaId,
        pageNumber: index === 0 ? 1 : 2,
        kind: index === 0 ? ('page' as const) : ('crop' as const),
        mimeType: 'image/jpeg' as const,
        width: 1000,
        height: 1000,
        byteLength: 3,
        pageRegion: { x: 0, y: 0, width: 1000, height: 1000 },
        dataBase64: 'YWJj',
      }),
    );
    const input: ExtractionInput = {
      documentId: 'flyer-1',
      media,
      hints: {
        storeName: null,
        validFrom: null,
        validUntil: null,
        language: 'pt-BR',
        currency: 'BRL',
      },
    };

    const result = await provider.extract(input);

    expect(generateContent).toHaveBeenCalledTimes(1);
    const sdkRequest = generateContent.mock.calls[0]?.[0];
    expect(sdkRequest?.config?.httpOptions).toEqual({
      timeout: 120_000,
      retryOptions: { attempts: 1 },
    });
    expect(sdkRequest?.config?.thinkingConfig).toEqual({
      thinkingLevel: 'MINIMAL',
    });
    expect(sdkRequest?.config?.temperature).toBeUndefined();
    expect(result.providerRequestCount).toBe(1);
    expect(result.usage.totalTokens).toBe(120);
  });
});
