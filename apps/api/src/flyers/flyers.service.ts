import {
  BadRequestException,
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash } from 'node:crypto';
import { DataSource, QueryFailedError, Repository } from 'typeorm';

import {
  buildProductKey,
  buildStoreKey,
  comparisonPrice,
  normalizeText,
} from '../common/text';
import type { Environment } from '../config/environment';
import {
  FlyerEntity,
  OfferEntity,
  ProductEntity,
  StoreEntity,
} from '../database/entities';
import {
  EXTRACTION_PROVIDER,
  type ExtractionProvider,
} from '../extraction/extraction-provider';
import { MediaService } from '../media/media.service';
import { StoresService } from '../stores/stores.service';
import type {
  OfferInputDto,
  ReviewOfferDto,
  UpdateFlyerDto,
  UploadFlyerDto,
} from './flyer.dto';

@Injectable()
export class FlyersService {
  constructor(
    @InjectRepository(FlyerEntity)
    private readonly flyers: Repository<FlyerEntity>,
    @InjectRepository(OfferEntity)
    private readonly offers: Repository<OfferEntity>,
    @InjectRepository(ProductEntity)
    private readonly products: Repository<ProductEntity>,
    @InjectRepository(StoreEntity)
    private readonly storesRepository: Repository<StoreEntity>,
    private readonly stores: StoresService,
    private readonly media: MediaService,
    private readonly dataSource: DataSource,
    private readonly config: ConfigService<Environment, true>,
    @Inject(EXTRACTION_PROVIDER)
    private readonly extraction: ExtractionProvider,
  ) {}

  private present(flyer: FlyerEntity): Record<string, unknown> {
    const value = { ...flyer } as Record<string, unknown>;
    delete value.filePath;
    delete value.sha256;
    delete value.extractionRaw;
    delete value.mediaManifest;
    return value;
  }

  async list() {
    return this.flyers
      .createQueryBuilder('flyer')
      .leftJoin(StoreEntity, 'store', 'store.id = flyer.store_id')
      .leftJoin(OfferEntity, 'offer', 'offer.flyer_id = flyer.id')
      .select('flyer')
      .addSelect('store.name', 'storeName')
      .addSelect('store.branch', 'storeBranch')
      .addSelect('COUNT(offer.id)', 'offerCount')
      .groupBy('flyer.id')
      .addGroupBy('store.name')
      .addGroupBy('store.branch')
      .orderBy('flyer.created_at', 'DESC')
      .getRawAndEntities()
      .then(({ entities, raw }) =>
        entities.map((flyer, index) => ({
          ...this.present(flyer),
          storeName: (raw[index] as { storeName?: string }).storeName ?? null,
          storeBranch:
            (raw[index] as { storeBranch?: string }).storeBranch ?? null,
          offerCount: Number(
            (raw[index] as { offerCount?: string }).offerCount ?? 0,
          ),
        })),
      );
  }

  async getEntity(id: string): Promise<FlyerEntity> {
    const flyer = await this.flyers.findOneBy({ id });
    if (!flyer) throw new NotFoundException('Folheto não encontrado.');
    return flyer;
  }

  async detail(id: string) {
    const flyer = await this.getEntity(id);
    const [store, offers] = await Promise.all([
      flyer.storeId
        ? this.storesRepository.findOneBy({ id: flyer.storeId })
        : null,
      this.offers.find({ where: { flyerId: id }, order: { id: 'ASC' } }),
    ]);
    const manifest = flyer.mediaManifest as {
      items?: Array<{ mediaId: string; [key: string]: unknown }>;
    } | null;
    return {
      ...this.present(flyer),
      store,
      offers,
      originalUrl: `/api/flyers/${id}/file`,
      media: (manifest?.items ?? []).map((item) => ({
        ...item,
        url: `/api/flyers/${id}/media/${item.mediaId}`,
      })),
    };
  }

  async upload(file: Express.Multer.File | undefined, input: UploadFlyerDto) {
    if (!file?.buffer.length)
      throw new BadRequestException('Selecione um arquivo.');
    if (
      input.validFrom &&
      input.validUntil &&
      input.validUntil < input.validFrom
    ) {
      throw new BadRequestException(
        'A validade final não pode ser anterior à inicial.',
      );
    }
    if (input.storeId) await this.stores.get(input.storeId);
    const stored = await this.media.storeOriginal(
      file.buffer,
      file.originalname,
    );
    const duplicate = await this.flyers.findOneBy({ sha256: stored.sha256 });
    if (duplicate) {
      throw new ConflictException({
        message: 'Este arquivo já foi enviado.',
        flyerId: duplicate.id,
      });
    }
    const flyer = this.flyers.create({
      ...stored,
      storeId: input.storeId ?? null,
      validFrom: input.validFrom ?? null,
      validUntil: input.validUntil ?? null,
      status: 'DRAFT',
    });
    try {
      return this.present(await this.flyers.save(flyer));
    } catch (error) {
      if (error instanceof QueryFailedError) {
        throw new ConflictException('Este arquivo já foi enviado.');
      }
      throw error;
    }
  }

  async update(id: string, input: UpdateFlyerDto) {
    const flyer = await this.getEntity(id);
    if (input.storeId) await this.stores.get(input.storeId);
    flyer.storeId = input.storeId === undefined ? flyer.storeId : input.storeId;
    flyer.validFrom =
      input.validFrom === undefined ? flyer.validFrom : input.validFrom;
    flyer.validUntil =
      input.validUntil === undefined ? flyer.validUntil : input.validUntil;
    if (
      flyer.validFrom &&
      flyer.validUntil &&
      flyer.validUntil < flyer.validFrom
    ) {
      throw new BadRequestException(
        'A validade final não pode ser anterior à inicial.',
      );
    }
    flyer.updatedAt = new Date();
    return this.present(await this.flyers.save(flyer));
  }

  async extract(id: string) {
    const flyer = await this.getEntity(id);
    if (flyer.status === 'CONFIRMED') {
      throw new ConflictException(
        'Reabra ou duplique o folheto antes de extrair novamente.',
      );
    }
    if (flyer.status === 'PROCESSING') {
      throw new ConflictException(
        'A extração deste folheto já está em andamento.',
      );
    }
    const provider = this.config.get('EXTRACTION_PROVIDER', { infer: true });
    if (provider !== 'gemini') {
      throw new ServiceUnavailableException(
        'A extração por IA está desabilitada.',
      );
    }
    if (!this.config.get('GEMINI_API_KEY', { infer: true })) {
      throw new ServiceUnavailableException(
        'A chave do Gemini ainda não foi configurada.',
      );
    }

    flyer.status = 'PROCESSING';
    flyer.errorCode = null;
    flyer.errorMessage = null;
    flyer.extractionAttemptCount += 1;
    flyer.updatedAt = new Date();
    await this.flyers.save(flyer);

    try {
      const prepared = await this.media.prepare(flyer);
      flyer.mediaManifest = prepared.manifest;
      flyer.pageCount = prepared.manifest.sourcePageCount;
      flyer.extractionProvider = 'gemini';
      flyer.extractionModel = this.config.get('GEMINI_MODEL', { infer: true });
      flyer.providerRequestCount += 1;
      await this.flyers.save(flyer);

      const response = await this.extraction.extract({
        documentId: flyer.id,
        media: prepared.media,
        hints: {
          storeName: null,
          validFrom: flyer.validFrom,
          validUntil: flyer.validUntil,
          language: 'pt-BR',
          currency: 'BRL',
        },
      });
      const manifestIds = new Set(
        prepared.manifest.items.map((item) => item.mediaId),
      );
      if (
        response.result.offers.some(
          (offer) => !manifestIds.has(offer.source.mediaId),
        )
      ) {
        throw new BadRequestException(
          'A IA retornou uma referência de mídia inexistente.',
        );
      }

      await this.dataSource.transaction(async (manager) => {
        await manager.delete(OfferEntity, { flyerId: flyer.id });
        let storeId = flyer.storeId;
        if (!storeId && response.result.document.storeName) {
          const storeName = response.result.document.storeName;
          const normalizedKey = buildStoreKey({ name: storeName });
          const store =
            (await manager.findOneBy(StoreEntity, { normalizedKey })) ??
            (await manager.save(
              manager.create(StoreEntity, {
                name: storeName,
                branch: null,
                city: null,
                normalizedKey,
              }),
            ));
          storeId = store.id;
        }
        const seen = new Set<string>();
        for (const extracted of response.result.offers) {
          const sourceHash = createHash('sha256')
            .update(
              JSON.stringify({
                name: normalizeText(extracted.productName),
                brand: normalizeText(extracted.brand),
                variant: normalizeText(extracted.variant),
                price: extracted.pricing.price,
                basisQuantity: extracted.pricing.basisQuantity,
                basisUnit: extracted.pricing.basisUnit,
                quantity: extracted.package.quantity,
                unit: extracted.package.unit,
                requiresClub: extracted.conditions.requiresClub,
                condition: normalizeText(extracted.conditions.text),
              }),
            )
            .digest('hex');
          if (seen.has(sourceHash)) continue;
          seen.add(sourceHash);

          const canonicalKey = buildProductKey({
            name: extracted.productName,
            brand: extracted.brand,
            variant: extracted.variant,
            packageQuantity: extracted.package.quantity,
            packageUnit: extracted.package.unit,
            packageType: extracted.package.type,
          });
          const product = await manager.findOneBy(ProductEntity, {
            canonicalKey,
          });
          const comparable = comparisonPrice({
            price: extracted.pricing.price,
            basisQuantity: extracted.pricing.basisQuantity,
            basisUnit: extracted.pricing.basisUnit,
          });
          await manager.save(
            manager.create(OfferEntity, {
              flyerId: flyer.id,
              productId: product?.id ?? null,
              entrySource: 'AI',
              rawName: extracted.productName,
              rawText: extracted.rawText,
              rawBrand: extracted.brand,
              rawVariant: extracted.variant,
              rawQuantityText:
                extracted.package.quantity && extracted.package.unit
                  ? `${extracted.package.quantity} ${extracted.package.unit}`
                  : null,
              rawPackageQuantity: extracted.package.quantity
                ? String(extracted.package.quantity)
                : null,
              rawPackageUnit: extracted.package.unit,
              rawPackageType: extracted.package.type,
              price: extracted.pricing.price.toFixed(2),
              priceBasisQuantity: String(extracted.pricing.basisQuantity),
              priceBasisUnit: extracted.pricing.basisUnit,
              comparisonPrice: comparable ? String(comparable.price) : null,
              comparisonUnit: comparable?.unit ?? null,
              requiresClub: extracted.conditions.requiresClub,
              conditionText: extracted.conditions.text,
              extractionConfidence: String(extracted.confidence.overall),
              matchConfidence: product ? '1' : null,
              reviewStatus: 'PENDING',
              sourceMediaId: extracted.source.mediaId,
              sourcePageNumber: extracted.source.pageNumber,
              bbox: extracted.source.bbox,
              warnings: extracted.warnings,
              sourceHash,
            }),
          );
        }

        flyer.storeId = storeId;
        flyer.validFrom = flyer.validFrom ?? response.result.document.validFrom;
        flyer.validUntil =
          flyer.validUntil ?? response.result.document.validUntil;
        flyer.extractedStoreName = response.result.document.storeName;
        flyer.extractionRaw = response.rawResponse as Record<string, unknown>;
        flyer.extractionUsage = response.usage;
        flyer.extractionWarnings = response.result.warnings;
        flyer.extractionCostUsd = '0';
        flyer.status = 'REVIEW';
        flyer.updatedAt = new Date();
        await manager.save(flyer);
      });
      return this.detail(id);
    } catch (error) {
      flyer.status = 'DRAFT';
      flyer.errorCode =
        error instanceof HttpException
          ? `HTTP_${error.getStatus()}`
          : 'EXTRACTION_FAILED';
      flyer.errorMessage =
        error instanceof Error
          ? error.message.slice(0, 1000)
          : 'Falha desconhecida';
      flyer.updatedAt = new Date();
      await this.flyers.save(flyer);
      throw error;
    }
  }

  private assignOffer(
    offer: OfferEntity,
    input: OfferInputDto | ReviewOfferDto,
  ) {
    const comparable = comparisonPrice({
      price: input.price,
      basisQuantity: input.priceBasisQuantity,
      basisUnit: input.priceBasisUnit,
    });
    offer.productId = input.productId || null;
    offer.rawName = input.rawName.trim();
    offer.rawText = input.rawText?.trim() || null;
    offer.rawBrand = input.rawBrand?.trim() || null;
    offer.rawVariant = input.rawVariant?.trim() || null;
    offer.rawPackageQuantity = input.rawPackageQuantity
      ? String(input.rawPackageQuantity)
      : null;
    offer.rawPackageUnit = input.rawPackageUnit ?? null;
    offer.rawPackageType = input.rawPackageType;
    offer.rawQuantityText =
      input.rawPackageQuantity && input.rawPackageUnit
        ? `${input.rawPackageQuantity} ${input.rawPackageUnit}`
        : null;
    offer.price = input.price.toFixed(2);
    offer.priceBasisQuantity = String(input.priceBasisQuantity);
    offer.priceBasisUnit = input.priceBasisUnit;
    offer.comparisonPrice = comparable ? String(comparable.price) : null;
    offer.comparisonUnit = comparable?.unit ?? null;
    offer.requiresClub = input.requiresClub;
    offer.conditionText = input.conditionText?.trim() || null;
    offer.updatedAt = new Date();
  }

  async addManualOffer(flyerId: string, input: OfferInputDto) {
    const flyer = await this.getEntity(flyerId);
    if (flyer.status === 'CONFIRMED')
      throw new ConflictException('O folheto já está confirmado.');
    if (input.productId) await this.ensureProduct(input.productId);
    const offer = this.offers.create({
      flyerId,
      entrySource: 'MANUAL',
      reviewStatus: 'PENDING',
    });
    this.assignOffer(offer, input);
    flyer.status = 'REVIEW';
    flyer.updatedAt = new Date();
    await this.flyers.save(flyer);
    return this.offers.save(offer);
  }

  async reviewOffer(id: string, input: ReviewOfferDto) {
    const offer = await this.offers.findOneBy({ id });
    if (!offer) throw new NotFoundException('Oferta não encontrada.');
    const flyer = await this.getEntity(offer.flyerId);
    if (flyer.status === 'CONFIRMED')
      throw new ConflictException('O folheto já está confirmado.');
    if (input.reviewStatus === 'CONFIRMED' && !input.productId) {
      throw new BadRequestException(
        'Associe um produto antes de confirmar a oferta.',
      );
    }
    if (input.productId) await this.ensureProduct(input.productId);
    this.assignOffer(offer, input);
    offer.reviewStatus = input.reviewStatus;
    return this.offers.save(offer);
  }

  async removeOffer(id: string): Promise<void> {
    const offer = await this.offers.findOneBy({ id });
    if (!offer) throw new NotFoundException('Oferta não encontrada.');
    const flyer = await this.getEntity(offer.flyerId);
    if (flyer.status === 'CONFIRMED')
      throw new ConflictException('O folheto já está confirmado.');
    await this.offers.remove(offer);
  }

  private async ensureProduct(id: string): Promise<void> {
    if (!(await this.products.existsBy({ id })))
      throw new NotFoundException('Produto não encontrado.');
  }

  async confirm(id: string) {
    const flyer = await this.dataSource.transaction(async (manager) => {
      const flyer = await manager.findOneBy(FlyerEntity, { id });
      if (!flyer) throw new NotFoundException('Folheto não encontrado.');
      if (!flyer.storeId || !flyer.validFrom || !flyer.validUntil) {
        throw new BadRequestException(
          'Informe mercado e validade antes de confirmar.',
        );
      }
      const offers = await manager.findBy(OfferEntity, { flyerId: id });
      if (!offers.some((offer) => offer.reviewStatus === 'CONFIRMED')) {
        throw new BadRequestException('Confirme pelo menos uma oferta.');
      }
      if (offers.some((offer) => offer.reviewStatus === 'PENDING')) {
        throw new BadRequestException(
          'Revise ou rejeite todas as ofertas pendentes.',
        );
      }
      flyer.status = 'CONFIRMED';
      flyer.confirmedAt = new Date();
      flyer.updatedAt = new Date();
      return manager.save(flyer);
    });
    return this.present(flyer);
  }

  async reopen(id: string) {
    const flyer = await this.getEntity(id);
    if (flyer.status !== 'CONFIRMED') {
      throw new ConflictException(
        'Somente folhetos confirmados podem ser reabertos.',
      );
    }
    flyer.status = 'REVIEW';
    flyer.confirmedAt = null;
    flyer.updatedAt = new Date();
    return this.present(await this.flyers.save(flyer));
  }

  async remove(id: string): Promise<void> {
    const flyer = await this.getEntity(id);
    if (flyer.status === 'CONFIRMED') {
      throw new ConflictException(
        'Reabra o folheto antes de removê-lo para evitar apagar preços publicados por engano.',
      );
    }
    await this.flyers.remove(flyer);
    await this.media.removeFlyerFiles(flyer.filePath);
  }
}
