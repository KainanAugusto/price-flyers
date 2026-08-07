import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { normalizeText } from '../common/text';
import {
  FlyerEntity,
  OfferEntity,
  ProductEntity,
  StoreEntity,
} from '../database/entities';

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(FlyerEntity)
    private readonly flyers: Repository<FlyerEntity>,
    @InjectRepository(OfferEntity)
    private readonly offers: Repository<OfferEntity>,
  ) {}

  async overview(query?: string) {
    const normalizedQuery = normalizeText(query);
    const currentBuilder = this.offers
      .createQueryBuilder('offer')
      .select('offer.id', 'offerId')
      .addSelect('offer.price', 'price')
      .addSelect('offer.comparison_price', 'comparisonPrice')
      .addSelect('offer.comparison_unit', 'comparisonUnit')
      .addSelect('offer.price_basis_quantity', 'priceBasisQuantity')
      .addSelect('offer.price_basis_unit', 'priceBasisUnit')
      .addSelect('offer.requires_club', 'requiresClub')
      .addSelect('offer.condition_text', 'conditionText')
      .addSelect('product.id', 'productId')
      .addSelect('product.name', 'productName')
      .addSelect('product.brand', 'productBrand')
      .addSelect('product.variant', 'productVariant')
      .addSelect('product.package_quantity', 'packageQuantity')
      .addSelect('product.package_unit', 'packageUnit')
      .addSelect('product.package_type', 'packageType')
      .addSelect('store.id', 'storeId')
      .addSelect('store.name', 'storeName')
      .addSelect('store.branch', 'storeBranch')
      .addSelect('store.city', 'storeCity')
      .addSelect('flyer.id', 'flyerId')
      .addSelect('flyer.valid_until', 'validUntil')
      .innerJoin(ProductEntity, 'product', 'product.id = offer.product_id')
      .innerJoin(FlyerEntity, 'flyer', 'flyer.id = offer.flyer_id')
      .innerJoin(StoreEntity, 'store', 'store.id = flyer.store_id')
      .where("offer.review_status = 'CONFIRMED'")
      .andWhere("flyer.status = 'CONFIRMED'")
      .andWhere('CURRENT_DATE BETWEEN flyer.valid_from AND flyer.valid_until')
      .andWhere('offer.requires_club = FALSE')
      .andWhere('offer.condition_text IS NULL');
    if (normalizedQuery) {
      currentBuilder.andWhere(
        '(product.normalized_name LIKE :query OR product.normalized_brand LIKE :query OR product.normalized_variant LIKE :query)',
        { query: `%${normalizedQuery}%` },
      );
    }
    const [currentOffers, statusCounts, productCount, storeCount] =
      await Promise.all([
        currentBuilder
          .orderBy('product.name', 'ASC')
          .addOrderBy(
            "CASE WHEN product.package_type = 'bulk' THEN offer.comparison_price ELSE offer.price END",
            'ASC',
          )
          .limit(200)
          .getRawMany(),
        this.flyers
          .createQueryBuilder('flyer')
          .select('flyer.status', 'status')
          .addSelect('COUNT(*)', 'count')
          .groupBy('flyer.status')
          .getRawMany<{ status: string; count: string }>(),
        this.offers
          .createQueryBuilder('offer')
          .select('COUNT(DISTINCT offer.product_id)', 'count')
          .innerJoin(FlyerEntity, 'flyer', 'flyer.id = offer.flyer_id')
          .where("offer.review_status = 'CONFIRMED'")
          .andWhere("flyer.status = 'CONFIRMED'")
          .getRawOne<{ count: string }>(),
        this.flyers.manager.getRepository(StoreEntity).count(),
      ]);
    return {
      stats: {
        flyers: Object.fromEntries(
          statusCounts.map((item) => [item.status, Number(item.count)]),
        ),
        products: Number(productCount?.count ?? 0),
        stores: storeCount,
        currentOffers: currentOffers.length,
      },
      currentOffers,
    };
  }
}
