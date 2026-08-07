import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export type OfferReviewStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED';

@Entity({ name: 'offers' })
@Index('offers_flyer_idx', ['flyerId'])
@Index('offers_product_status_idx', ['productId', 'reviewStatus'])
export class OfferEntity {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id!: string;

  @Column({ name: 'flyer_id', type: 'bigint' })
  flyerId!: string;

  @Column({ name: 'product_id', type: 'bigint', nullable: true })
  productId!: string | null;

  @Column({ name: 'entry_source', type: 'text', default: 'AI' })
  entrySource!: 'AI' | 'MANUAL';

  @Column({ name: 'raw_name', type: 'text' })
  rawName!: string;

  @Column({ name: 'raw_text', type: 'text', nullable: true })
  rawText!: string | null;

  @Column({ name: 'raw_brand', type: 'text', nullable: true })
  rawBrand!: string | null;

  @Column({ name: 'raw_variant', type: 'text', nullable: true })
  rawVariant!: string | null;

  @Column({ name: 'raw_quantity_text', type: 'text', nullable: true })
  rawQuantityText!: string | null;

  @Column({
    name: 'raw_package_quantity',
    type: 'numeric',
    precision: 12,
    scale: 3,
    nullable: true,
  })
  rawPackageQuantity!: string | null;

  @Column({ name: 'raw_package_unit', type: 'text', nullable: true })
  rawPackageUnit!: 'g' | 'kg' | 'ml' | 'l' | 'un' | null;

  @Column({ name: 'raw_package_type', type: 'text', default: 'unknown' })
  rawPackageType!: 'package' | 'bulk' | 'unknown';

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  price!: string;

  @Column({
    name: 'price_basis_quantity',
    type: 'numeric',
    precision: 12,
    scale: 3,
    default: 1,
  })
  priceBasisQuantity!: string;

  @Column({ name: 'price_basis_unit', type: 'text' })
  priceBasisUnit!: 'g' | 'kg' | 'ml' | 'l' | 'un';

  @Column({
    name: 'comparison_price',
    type: 'numeric',
    precision: 12,
    scale: 4,
    nullable: true,
  })
  comparisonPrice!: string | null;

  @Column({ name: 'comparison_unit', type: 'text', nullable: true })
  comparisonUnit!: 'kg' | 'l' | 'un' | null;

  @Column({ name: 'requires_club', type: 'boolean', default: false })
  requiresClub!: boolean;

  @Column({ name: 'condition_text', type: 'text', nullable: true })
  conditionText!: string | null;

  @Column({
    name: 'extraction_confidence',
    type: 'numeric',
    precision: 4,
    scale: 3,
    nullable: true,
  })
  extractionConfidence!: string | null;

  @Column({
    name: 'match_confidence',
    type: 'numeric',
    precision: 4,
    scale: 3,
    nullable: true,
  })
  matchConfidence!: string | null;

  @Column({ name: 'review_status', type: 'text', default: 'PENDING' })
  reviewStatus!: OfferReviewStatus;

  @Column({ name: 'source_media_id', type: 'text', nullable: true })
  sourceMediaId!: string | null;

  @Column({ name: 'source_page_number', type: 'integer', nullable: true })
  sourcePageNumber!: number | null;

  @Column({ type: 'jsonb', nullable: true })
  bbox!: Record<string, unknown> | null;

  @Column({ type: 'jsonb', nullable: true })
  warnings!: string[] | null;

  @Column({ name: 'source_hash', type: 'char', length: 64, nullable: true })
  sourceHash!: string | null;

  @Column({
    name: 'created_at',
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
  })
  createdAt!: Date;

  @Column({
    name: 'updated_at',
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
  })
  updatedAt!: Date;
}
