import { ExtractionResultSchema } from '@price-flyers/contracts';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { toGeminiJsonSchema } from '../src/extraction/gemini-schema';

describe('Gemini JSON Schema compatibility', () => {
  it('removes unsupported keywords and preserves literals as enums', () => {
    const schema = toGeminiJsonSchema(z.toJSONSchema(ExtractionResultSchema));
    const serialized = JSON.stringify(schema);

    for (const keyword of [
      '$schema',
      '"const"',
      '"default"',
      'exclusiveMinimum',
      'maxLength',
      'minLength',
      '"pattern"',
    ]) {
      expect(serialized).not.toContain(keyword);
    }
    expect(serialized).toContain('"enum":["1.0"]');
    expect(serialized).toContain('"enum":["BRL"]');
  });
});
