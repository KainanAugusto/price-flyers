import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { QueryFailedError, Repository } from 'typeorm';

import { buildProductKey, normalizeText, toBasePackage } from '../common/text';
import type { Environment } from '../config/environment';
import {
  FlyerEntity,
  OfferEntity,
  ProductEntity,
  StoreEntity,
} from '../database/entities';
import type { CreateProductDto, UpdateProductDto } from './product.dto';

type ObservationRow = {
  offerId: string;
  price: string;
  priceBasisQuantity: string;
  priceBasisUnit: 'g' | 'kg' | 'ml' | 'l' | 'un';
  comparisonPrice: string | null;
  comparisonUnit: 'kg' | 'l' | 'un' | null;
  conditionText: string | null;
  requiresClub: boolean;
  validFrom: string;
  validUntil: string;
  flyerId: string;
  storeId: string;
  storeName: string;
  storeBranch: string | null;
  storeCity: string | null;
  isCurrent: boolean;
};

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(ProductEntity)
    private readonly products: Repository<ProductEntity>,
    @InjectRepository(OfferEntity)
    private readonly offers: Repository<OfferEntity>,
    private readonly config: ConfigService<Environment, true>,
  ) {}

  async list(query?: string): Promise<ProductEntity[]> {
    const normalized = normalizeText(query);
    const builder = this.products.createQueryBuilder('product');
    if (normalized) {
      builder.where(
        'product.normalized_name LIKE :query OR product.normalized_brand LIKE :query OR product.normalized_variant LIKE :query',
        { query: `%${normalized}%` },
      );
    }
    return builder.orderBy('product.name', 'ASC').limit(100).getMany();
  }

  async get(id: string): Promise<ProductEntity> {
    const product = await this.products.findOneBy({ id });
    if (!product) throw new NotFoundException('Produto não encontrado.');
    return product;
  }

  async create(input: CreateProductDto): Promise<ProductEntity> {
    return this.persist(this.products.create(), input);
  }

  async update(id: string, input: UpdateProductDto): Promise<ProductEntity> {
    const product = await this.get(id);
    return this.persist(product, input);
  }

  private async persist(
    product: ProductEntity,
    input: CreateProductDto | UpdateProductDto,
  ): Promise<ProductEntity> {
    const current = product.id ? product : null;
    const name = input.name ?? current?.name;
    if (!name) throw new ConflictException('Nome do produto é obrigatório.');
    const brand =
      input.brand === undefined
        ? (current?.brand ?? null)
        : input.brand || null;
    const variant =
      input.variant === undefined
        ? (current?.variant ?? null)
        : input.variant || null;
    const packageQuantity =
      input.packageQuantity === undefined
        ? current?.packageQuantity
          ? Number(current.packageQuantity)
          : null
        : input.packageQuantity;
    const packageUnit =
      input.packageUnit === undefined
        ? (current?.packageUnit ?? null)
        : input.packageUnit;
    const packageType = input.packageType ?? current?.packageType ?? 'unknown';
    const base = toBasePackage(packageQuantity ?? null, packageUnit ?? null);
    if ((packageQuantity === null) !== (packageUnit === null)) {
      throw new BadRequestException(
        'Informe quantidade e unidade da embalagem juntas.',
      );
    }

    product.name = name;
    product.normalizedName = normalizeText(name) ?? name;
    product.brand = brand;
    product.normalizedBrand = normalizeText(brand);
    product.variant = variant;
    product.normalizedVariant = normalizeText(variant);
    product.packageQuantity =
      base.quantity === null ? null : String(base.quantity);
    product.packageUnit = base.unit;
    product.packageType = packageType;
    product.canonicalKey = buildProductKey({
      name,
      brand,
      variant,
      packageQuantity,
      packageUnit,
      packageType,
    });
    product.updatedAt = new Date();
    try {
      return await this.products.save(product);
    } catch (error) {
      if (error instanceof QueryFailedError) {
        throw new ConflictException('Já existe um produto canônico idêntico.');
      }
      throw error;
    }
  }

  async findExact(input: CreateProductDto): Promise<ProductEntity | null> {
    return this.products.findOneBy({ canonicalKey: buildProductKey(input) });
  }

  async remove(id: string): Promise<void> {
    const product = await this.get(id);
    try {
      await this.products.remove(product);
    } catch (error) {
      if (error instanceof QueryFailedError) {
        throw new ConflictException(
          'O produto possui ofertas e não pode ser removido.',
        );
      }
      throw error;
    }
  }

  async detail(id: string) {
    const product = await this.get(id);
    const historyWindow = this.config.get('HISTORY_WINDOW_DAYS', {
      infer: true,
    });
    const observations = await this.offers
      .createQueryBuilder('offer')
      .select('offer.id', 'offerId')
      .addSelect('offer.price', 'price')
      .addSelect('offer.price_basis_quantity', 'priceBasisQuantity')
      .addSelect('offer.price_basis_unit', 'priceBasisUnit')
      .addSelect('offer.comparison_price', 'comparisonPrice')
      .addSelect('offer.comparison_unit', 'comparisonUnit')
      .addSelect('offer.condition_text', 'conditionText')
      .addSelect('offer.requires_club', 'requiresClub')
      .addSelect('flyer.valid_from', 'validFrom')
      .addSelect('flyer.valid_until', 'validUntil')
      .addSelect('flyer.id', 'flyerId')
      .addSelect('store.id', 'storeId')
      .addSelect('store.name', 'storeName')
      .addSelect('store.branch', 'storeBranch')
      .addSelect('store.city', 'storeCity')
      .addSelect(
        'CURRENT_DATE BETWEEN flyer.valid_from AND flyer.valid_until',
        'isCurrent',
      )
      .innerJoin(FlyerEntity, 'flyer', 'flyer.id = offer.flyer_id')
      .innerJoin(StoreEntity, 'store', 'store.id = flyer.store_id')
      .where('offer.product_id = :id', { id })
      .andWhere("offer.review_status = 'CONFIRMED'")
      .andWhere("flyer.status = 'CONFIRMED'")
      .andWhere(
        `flyer.valid_from >= CURRENT_DATE - (:days * INTERVAL '1 day')`,
        {
          days: historyWindow,
        },
      )
      .orderBy('flyer.valid_from', 'DESC')
      .getRawMany<ObservationRow>();

    const unconditional = observations.filter(
      (item) => !item.requiresClub && !item.conditionText,
    );
    const metric = (item: ObservationRow) =>
      product.packageType === 'bulk' && item.comparisonPrice
        ? Number(item.comparisonPrice)
        : Number(item.price);
    const values = unconditional.map(metric);
    const average = values.length
      ? values.reduce((sum, value) => sum + value, 0) / values.length
      : null;
    const current = observations
      .filter(
        (item) => item.isCurrent && !item.requiresClub && !item.conditionText,
      )
      .sort((a, b) => metric(a) - metric(b));
    const minObservations = this.config.get('MIN_HISTORY_OBSERVATIONS', {
      infer: true,
    });
    const cheapThreshold =
      1 - this.config.get('CHEAP_THRESHOLD_PERCENT', { infer: true }) / 100;
    const expensiveThreshold =
      1 + this.config.get('EXPENSIVE_THRESHOLD_PERCENT', { infer: true }) / 100;
    const classify = (item: ObservationRow) => {
      const priorValues = unconditional
        .filter((observation) => observation.validFrom < item.validFrom)
        .map(metric);
      if (priorValues.length < minObservations) {
        return {
          classification: 'insufficient_history' as const,
          historicalAverage: null,
        };
      }
      const historicalAverage =
        priorValues.reduce((sum, value) => sum + value, 0) / priorValues.length;
      const value = metric(item);
      return {
        historicalAverage,
        classification:
          value <= historicalAverage * cheapThreshold
            ? ('cheap' as const)
            : value >= historicalAverage * expensiveThreshold
              ? ('expensive' as const)
              : ('normal' as const),
      };
    };

    return {
      product,
      summary: {
        observations: values.length,
        average,
        minimum: values.length ? Math.min(...values) : null,
        maximum: values.length ? Math.max(...values) : null,
        unit:
          product.packageType === 'bulk'
            ? (unconditional.find((item) => item.comparisonUnit)
                ?.comparisonUnit ?? null)
            : null,
      },
      current: current.map((item) => ({ ...item, ...classify(item) })),
      history: observations,
    };
  }
}
