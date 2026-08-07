import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export type FlyerStatus =
  'DRAFT' | 'PROCESSING' | 'REVIEW' | 'CONFIRMED' | 'FAILED';

@Entity({ name: 'flyers' })
@Index('flyers_sha256_unique', ['sha256'], { unique: true })
export class FlyerEntity {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id!: string;

  @Column({ name: 'store_id', type: 'bigint', nullable: true })
  storeId!: string | null;

  @Column({ name: 'original_filename', type: 'text' })
  originalFilename!: string;

  @Column({ name: 'mime_type', type: 'text' })
  mimeType!: string;

  @Column({ name: 'file_path', type: 'text' })
  filePath!: string;

  @Column({ type: 'char', length: 64 })
  sha256!: string;

  @Column({ name: 'valid_from', type: 'date', nullable: true })
  validFrom!: string | null;

  @Column({ name: 'valid_until', type: 'date', nullable: true })
  validUntil!: string | null;

  @Column({ name: 'extracted_store_name', type: 'text', nullable: true })
  extractedStoreName!: string | null;

  @Column({ name: 'page_count', type: 'integer', nullable: true })
  pageCount!: number | null;

  @Column({ type: 'text', default: 'DRAFT' })
  status!: FlyerStatus;

  @Column({ name: 'extraction_provider', type: 'text', nullable: true })
  extractionProvider!: string | null;

  @Column({ name: 'extraction_model', type: 'text', nullable: true })
  extractionModel!: string | null;

  @Column({ name: 'extraction_raw', type: 'jsonb', nullable: true })
  extractionRaw!: Record<string, unknown> | null;

  @Column({ name: 'media_manifest', type: 'jsonb', nullable: true })
  mediaManifest!: Record<string, unknown> | null;

  @Column({ name: 'extraction_usage', type: 'jsonb', nullable: true })
  extractionUsage!: Record<string, unknown> | null;

  @Column({ name: 'extraction_warnings', type: 'jsonb', nullable: true })
  extractionWarnings!: string[] | null;

  @Column({
    name: 'extraction_cost_usd',
    type: 'numeric',
    precision: 12,
    scale: 6,
    nullable: true,
  })
  extractionCostUsd!: string | null;

  @Column({ name: 'extraction_attempt_count', type: 'integer', default: 0 })
  extractionAttemptCount!: number;

  @Column({ name: 'provider_request_count', type: 'integer', default: 0 })
  providerRequestCount!: number;

  @Column({ name: 'error_code', type: 'text', nullable: true })
  errorCode!: string | null;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage!: string | null;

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

  @Column({ name: 'confirmed_at', type: 'timestamptz', nullable: true })
  confirmedAt!: Date | null;
}
