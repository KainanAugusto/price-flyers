import type { ConfigService } from '@nestjs/config';
import type { Repository } from 'typeorm';
import { describe, expect, it } from 'vitest';

import type { Environment } from '../src/config/environment';
import type { OfferEntity, ProductEntity } from '../src/database/entities';
import { ProductsService } from '../src/products/products.service';

describe('ProductsService.detail', () => {
  it('selects and returns the price basis of each observation', async () => {
    const selected = new Map<string, string>();
    const row = {
      offerId: 'offer-1',
      price: '9.90',
      priceBasisQuantity: '500.000',
      priceBasisUnit: 'g',
      comparisonPrice: null,
      comparisonUnit: null,
      conditionText: null,
      requiresClub: false,
      validFrom: '2026-01-01',
      validUntil: '2026-01-07',
      flyerId: 'flyer-1',
      storeId: 'store-1',
      storeName: 'Mercado',
      storeBranch: null,
      storeCity: null,
      isCurrent: true,
    };
    const builder: Record<string, unknown> = {};
    const chain = () => builder;
    builder.select = (column: string, alias: string) => {
      selected.set(alias, column);
      return builder;
    };
    builder.addSelect = builder.select;
    builder.innerJoin = chain;
    builder.where = chain;
    builder.andWhere = chain;
    builder.orderBy = chain;
    builder.getRawMany = () => Promise.resolve([row]);

    const product = {
      id: 'product-1',
      packageType: 'unit',
    } as unknown as ProductEntity;
    const products = {
      findOneBy: () => Promise.resolve(product),
    } as unknown as Repository<ProductEntity>;
    const offers = {
      createQueryBuilder: () => builder,
    } as unknown as Repository<OfferEntity>;
    const config = {
      get: (key: string) =>
        ({
          HISTORY_WINDOW_DAYS: 90,
          MIN_HISTORY_OBSERVATIONS: 3,
          CHEAP_THRESHOLD_PERCENT: 10,
          EXPENSIVE_THRESHOLD_PERCENT: 10,
        })[key],
    } as unknown as ConfigService<Environment, true>;

    const result = await new ProductsService(products, offers, config).detail(
      'product-1',
    );

    expect(selected.get('priceBasisQuantity')).toBe(
      'offer.price_basis_quantity',
    );
    expect(selected.get('priceBasisUnit')).toBe('offer.price_basis_unit');
    expect(result.history[0]).toMatchObject({
      priceBasisQuantity: '500.000',
      priceBasisUnit: 'g',
    });
    expect(result.current[0]).toMatchObject({
      priceBasisQuantity: '500.000',
      priceBasisUnit: 'g',
    });
  });
});
