import {
  BadGatewayException,
  GatewayTimeoutException,
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiError, ThinkingLevel } from '@google/genai';
import {
  ExtractionInputSchema,
  ExtractionResultSchema,
  type ExtractionInput,
  type ExtractionProviderResponse,
} from '@price-flyers/contracts';
import { z } from 'zod';

import type { Environment } from '../config/environment';
import type { ExtractionProvider } from './extraction-provider';
import { EXTRACTION_SYSTEM_PROMPT } from './extraction.prompt';
import {
  GeminiClientService,
  type GeminiGenerateResponse,
} from './gemini-client.service';
import { toGeminiJsonSchema } from './gemini-schema';

@Injectable()
export class GeminiExtractionProvider implements ExtractionProvider {
  constructor(
    private readonly client: GeminiClientService,
    private readonly config: ConfigService<Environment, true>,
  ) {}

  async extract(
    rawInput: ExtractionInput,
  ): Promise<ExtractionProviderResponse> {
    const input = ExtractionInputSchema.parse(rawInput);
    const apiKey = this.config.get('GEMINI_API_KEY', { infer: true });

    if (!apiKey) {
      throw new ServiceUnavailableException(
        'GEMINI_API_KEY is not configured.',
      );
    }

    const totalBytes = input.media.reduce(
      (total, item) => total + item.byteLength,
      0,
    );
    const maxBytes = this.config.get('EXTRACTION_MAX_MEDIA_BYTES', {
      infer: true,
    });

    if (totalBytes > maxBytes) {
      throw new ServiceUnavailableException(
        `Prepared media exceeds the configured single-request budget (${totalBytes}/${maxBytes} bytes).`,
      );
    }

    const parts = [
      {
        text: `${EXTRACTION_SYSTEM_PROMPT}\n\nDicas do documento: ${JSON.stringify(input.hints)}`,
      },
      ...input.media.flatMap((media) => [
        {
          text: `MEDIA_ID=${media.mediaId}; PAGE_NUMBER=${media.pageNumber}; KIND=${media.kind}`,
        },
        {
          inlineData: {
            mimeType: media.mimeType,
            data: media.dataBase64,
          },
        },
      ]),
      {
        text: 'Retorne agora o único JSON completo com todas as ofertas do documento.',
      },
    ];

    // Deliberadamente existe uma única invocação do SDK por tentativa.
    let response: GeminiGenerateResponse;
    try {
      response = await this.client.generateContent({
        model: this.config.get('GEMINI_MODEL', { infer: true }),
        contents: [{ role: 'user', parts }],
        config: {
          httpOptions: {
            timeout: this.config.get('EXTRACTION_TIMEOUT_MS', { infer: true }),
            retryOptions: { attempts: 1 },
          },
          responseMimeType: 'application/json',
          responseJsonSchema: toGeminiJsonSchema(
            z.toJSONSchema(ExtractionResultSchema),
          ),
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        },
      });
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 429) {
          throw new HttpException(
            'A cota do Gemini foi atingida. Tente novamente mais tarde.',
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }
        if (error.status === 401 || error.status === 403) {
          throw new ServiceUnavailableException(
            'O Gemini rejeitou a chave configurada.',
          );
        }
        throw new BadGatewayException(
          'O Gemini não conseguiu processar este folheto.',
        );
      }
      if (error instanceof Error && /timeout|timed out/i.test(error.message)) {
        throw new GatewayTimeoutException(
          'A análise excedeu o tempo limite. Tente novamente manualmente.',
        );
      }
      throw new BadGatewayException('Falha de comunicação com o Gemini.');
    }

    if (!response.text) {
      throw new ServiceUnavailableException(
        'Gemini returned an empty response.',
      );
    }

    let parsedJson: unknown;
    let result: z.infer<typeof ExtractionResultSchema>;
    try {
      parsedJson = JSON.parse(response.text);
      result = ExtractionResultSchema.parse(parsedJson);
    } catch {
      throw new BadGatewayException(
        'O Gemini retornou uma resposta fora do formato esperado.',
      );
    }
    const usage = response.usageMetadata;

    return {
      result,
      rawResponse: parsedJson,
      providerRequestCount: 1,
      usage: {
        inputTokens: usage?.promptTokenCount ?? null,
        outputTokens: usage?.candidatesTokenCount ?? null,
        totalTokens: usage?.totalTokenCount ?? null,
      },
    };
  }
}
