import { Module } from '@nestjs/common';

import { EXTRACTION_PROVIDER } from './extraction-provider';
import { GeminiClientService } from './gemini-client.service';
import { GeminiExtractionProvider } from './gemini-extraction.provider';

@Module({
  providers: [
    GeminiClientService,
    GeminiExtractionProvider,
    {
      provide: EXTRACTION_PROVIDER,
      useExisting: GeminiExtractionProvider,
    },
  ],
  exports: [EXTRACTION_PROVIDER],
})
export class ExtractionModule {}
