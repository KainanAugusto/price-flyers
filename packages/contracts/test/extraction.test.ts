import { describe, expect, it } from 'vitest';

import { ExtractionResultSchema } from '../src/extraction.js';

describe('ExtractionResultSchema', () => {
  it('accepts a traceable offer', () => {
    const result = ExtractionResultSchema.parse({
      schemaVersion: '1.0',
      document: {
        storeName: 'Mercado Exemplo',
        validFrom: '2026-08-07',
        validUntil: '2026-08-09',
        confidence: 0.98,
      },
      offers: [
        {
          source: {
            mediaId: 'page-1',
            pageNumber: 1,
            bbox: { x: 10, y: 20, width: 300, height: 200 },
          },
          rawText: 'MANTEIGA FRIMESA 200G R$ 10,58',
          productName: 'Manteiga',
          brand: 'Frimesa',
          variant: null,
          package: { quantity: 200, unit: 'g', type: 'package' },
          pricing: {
            price: 10.58,
            basisQuantity: 1,
            basisUnit: 'un',
            currency: 'BRL',
          },
          conditions: { requiresClub: false, text: null },
          confidence: {
            name: 0.99,
            brand: 0.99,
            price: 0.99,
            quantity: 0.99,
            overall: 0.99,
          },
          warnings: [],
        },
      ],
      warnings: [],
    });

    expect(result.offers[0]?.source.mediaId).toBe('page-1');
  });

  it('rejects an out-of-scale bounding box', () => {
    expect(() =>
      ExtractionResultSchema.parse({
        schemaVersion: '1.0',
        document: {
          storeName: null,
          validFrom: null,
          validUntil: null,
          confidence: 0,
        },
        offers: [
          {
            source: {
              mediaId: 'page-1',
              pageNumber: 1,
              bbox: { x: 1001, y: 0, width: 1, height: 1 },
            },
          },
        ],
      }),
    ).toThrow();
  });
});
