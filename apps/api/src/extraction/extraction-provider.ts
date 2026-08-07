import type {
  ExtractionInput,
  ExtractionProviderResponse,
} from '@price-flyers/contracts';

export const EXTRACTION_PROVIDER = Symbol('EXTRACTION_PROVIDER');

export interface ExtractionProvider {
  extract(input: ExtractionInput): Promise<ExtractionProviderResponse>;
}
