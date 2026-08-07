import { z } from 'zod';

export const MediaKindSchema = z.enum(['page', 'crop']);
export type MediaKind = z.infer<typeof MediaKindSchema>;

export const PixelRegionSchema = z.object({
  x: z.number().int().nonnegative(),
  y: z.number().int().nonnegative(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

export const MediaManifestItemSchema = z.object({
  mediaId: z.string().min(1).max(100),
  pageNumber: z.number().int().positive(),
  kind: MediaKindSchema,
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  byteLength: z.number().int().positive(),
  pageRegion: PixelRegionSchema,
});
export type MediaManifestItem = z.infer<typeof MediaManifestItemSchema>;

export const PreparedMediaSchema = MediaManifestItemSchema.extend({
  dataBase64: z.string().min(1),
});
export type PreparedMedia = z.infer<typeof PreparedMediaSchema>;

export const ExtractionInputSchema = z.object({
  documentId: z.string().min(1),
  media: z.array(PreparedMediaSchema).min(1).max(60),
  hints: z.object({
    storeName: z.string().trim().min(1).nullable().default(null),
    validFrom: z.iso.date().nullable().default(null),
    validUntil: z.iso.date().nullable().default(null),
    language: z.literal('pt-BR').default('pt-BR'),
    currency: z.literal('BRL').default('BRL'),
  }),
});
export type ExtractionInput = z.infer<typeof ExtractionInputSchema>;

const ConfidenceSchema = z.number().min(0).max(1);

export const NormalizedBoundingBoxSchema = z.object({
  x: z.number().int().min(0).max(1000),
  y: z.number().int().min(0).max(1000),
  width: z.number().int().positive().max(1000),
  height: z.number().int().positive().max(1000),
});

export const ExtractedOfferSchema = z.object({
  source: z.object({
    mediaId: z.string().min(1).max(100),
    pageNumber: z.number().int().positive(),
    bbox: NormalizedBoundingBoxSchema,
  }),
  rawText: z.string().min(1),
  productName: z.string().min(1),
  brand: z.string().min(1).nullable(),
  variant: z.string().min(1).nullable(),
  package: z.object({
    quantity: z.number().positive().nullable(),
    unit: z.enum(['g', 'kg', 'ml', 'l', 'un']).nullable(),
    type: z.enum(['package', 'bulk', 'unknown']),
  }),
  pricing: z.object({
    price: z.number().positive().max(99999.99),
    basisQuantity: z.number().positive(),
    basisUnit: z.enum(['g', 'kg', 'ml', 'l', 'un']),
    currency: z.literal('BRL'),
  }),
  conditions: z.object({
    requiresClub: z.boolean(),
    text: z.string().min(1).nullable(),
  }),
  confidence: z.object({
    name: ConfidenceSchema,
    brand: ConfidenceSchema,
    price: ConfidenceSchema,
    quantity: ConfidenceSchema,
    overall: ConfidenceSchema,
  }),
  warnings: z.array(z.string().min(1)).max(20).default([]),
});
export type ExtractedOffer = z.infer<typeof ExtractedOfferSchema>;

export const ExtractionResultSchema = z.object({
  schemaVersion: z.literal('1.0'),
  document: z.object({
    storeName: z.string().min(1).nullable(),
    validFrom: z.iso.date().nullable(),
    validUntil: z.iso.date().nullable(),
    confidence: ConfidenceSchema,
  }),
  offers: z.array(ExtractedOfferSchema).max(500),
  warnings: z.array(z.string().min(1)).max(100).default([]),
});
export type ExtractionResult = z.infer<typeof ExtractionResultSchema>;

export const MediaManifestSchema = z.object({
  version: z.literal('1.0'),
  sourcePageCount: z.number().int().positive(),
  totalBytes: z.number().int().nonnegative(),
  items: z.array(MediaManifestItemSchema).min(1),
});
export type MediaManifest = z.infer<typeof MediaManifestSchema>;

export type ExtractionProviderResponse = {
  result: ExtractionResult;
  rawResponse: unknown;
  providerRequestCount: 1;
  usage: {
    inputTokens: number | null;
    outputTokens: number | null;
    totalTokens: number | null;
  };
};
