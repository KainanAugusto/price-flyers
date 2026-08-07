import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';

import type { Environment } from '../config/environment';

export type GeminiGenerateRequest = Parameters<
  GoogleGenAI['models']['generateContent']
>[0];
export type GeminiGenerateResponse = Awaited<
  ReturnType<GoogleGenAI['models']['generateContent']>
>;

@Injectable()
export class GeminiClientService {
  private client: GoogleGenAI | null = null;
  private readonly apiKey: string;

  constructor(config: ConfigService<Environment, true>) {
    this.apiKey = config.get('GEMINI_API_KEY', { infer: true });
  }

  generateContent(
    request: GeminiGenerateRequest,
  ): Promise<GeminiGenerateResponse> {
    this.client ??= new GoogleGenAI({ apiKey: this.apiKey });
    return this.client.models.generateContent(request);
  }
}
