import { describe, expect, it } from 'vitest';

import {
  buildProductKey,
  buildStoreKey,
  comparisonPrice,
  normalizeText,
} from '../src/common/text';

describe('domain normalization', () => {
  it('normalizes accents, punctuation and whitespace', () => {
    expect(normalizeText('  Pão  de  Açúcar! ')).toBe('PAO DE ACUCAR');
  });

  it('keeps store branches distinct', () => {
    expect(
      buildStoreKey({ name: 'Amigão', branch: 'Centro', city: 'Birigui' }),
    ).not.toBe(
      buildStoreKey({ name: 'Amigão', branch: 'Norte', city: 'Birigui' }),
    );
  });

  it('canonicalizes equivalent package units', () => {
    const liters = buildProductKey({
      name: 'Leite UHT',
      brand: 'Líder',
      packageQuantity: 1,
      packageUnit: 'l',
      packageType: 'package',
    });
    const milliliters = buildProductKey({
      name: 'Leite UHT',
      brand: 'Lider',
      packageQuantity: 1000,
      packageUnit: 'ml',
      packageType: 'package',
    });
    expect(liters).toBe(milliliters);
  });

  it('computes comparable kilogram prices', () => {
    expect(
      comparisonPrice({ price: 7.5, basisQuantity: 500, basisUnit: 'g' }),
    ).toEqual({ price: 15, unit: 'kg' });
  });
});
