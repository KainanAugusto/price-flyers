import type { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1754524800000 implements MigrationInterface {
  name = 'InitialSchema1754524800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE stores (
        id BIGSERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        branch TEXT,
        city TEXT,
        normalized_key TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT stores_normalized_key_unique UNIQUE (normalized_key)
      );

      CREATE TABLE products (
        id BIGSERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        normalized_name TEXT NOT NULL,
        brand TEXT,
        normalized_brand TEXT,
        variant TEXT,
        normalized_variant TEXT,
        package_quantity NUMERIC(12, 3),
        package_unit TEXT,
        package_type TEXT NOT NULL DEFAULT 'unknown',
        canonical_key TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT products_canonical_key_unique UNIQUE (canonical_key),
        CONSTRAINT products_package_quantity_check CHECK (package_quantity IS NULL OR package_quantity > 0),
        CONSTRAINT products_package_unit_check CHECK (package_unit IS NULL OR package_unit IN ('g', 'ml', 'un')),
        CONSTRAINT products_package_type_check CHECK (package_type IN ('package', 'bulk', 'unknown'))
      );

      CREATE TABLE flyers (
        id BIGSERIAL PRIMARY KEY,
        store_id BIGINT REFERENCES stores(id),
        original_filename TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        file_path TEXT NOT NULL,
        sha256 CHAR(64) NOT NULL,
        valid_from DATE,
        valid_until DATE,
        status TEXT NOT NULL DEFAULT 'DRAFT',
        extraction_provider TEXT,
        extraction_model TEXT,
        extraction_raw JSONB,
        media_manifest JSONB,
        extraction_usage JSONB,
        extraction_cost_usd NUMERIC(12, 6),
        extraction_attempt_count INTEGER NOT NULL DEFAULT 0,
        provider_request_count INTEGER NOT NULL DEFAULT 0,
        error_code TEXT,
        error_message TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        confirmed_at TIMESTAMPTZ,
        CONSTRAINT flyers_sha256_unique UNIQUE (sha256),
        CONSTRAINT flyers_status_check CHECK (status IN ('DRAFT', 'PROCESSING', 'REVIEW', 'CONFIRMED', 'FAILED')),
        CONSTRAINT flyers_validity_check CHECK (valid_from IS NULL OR valid_until IS NULL OR valid_until >= valid_from),
        CONSTRAINT flyers_request_count_check CHECK (provider_request_count >= 0),
        CONSTRAINT flyers_attempt_count_check CHECK (extraction_attempt_count >= 0)
      );

      CREATE TABLE offers (
        id BIGSERIAL PRIMARY KEY,
        flyer_id BIGINT NOT NULL REFERENCES flyers(id) ON DELETE CASCADE,
        product_id BIGINT REFERENCES products(id),
        entry_source TEXT NOT NULL DEFAULT 'AI',
        raw_name TEXT NOT NULL,
        raw_brand TEXT,
        raw_variant TEXT,
        raw_quantity_text TEXT,
        price NUMERIC(12, 2) NOT NULL,
        price_basis_quantity NUMERIC(12, 3) NOT NULL DEFAULT 1,
        price_basis_unit TEXT NOT NULL,
        comparison_price NUMERIC(12, 4),
        comparison_unit TEXT,
        requires_club BOOLEAN NOT NULL DEFAULT FALSE,
        condition_text TEXT,
        extraction_confidence NUMERIC(4, 3),
        match_confidence NUMERIC(4, 3),
        review_status TEXT NOT NULL DEFAULT 'PENDING',
        source_media_id TEXT,
        source_page_number INTEGER,
        bbox JSONB,
        source_hash CHAR(64),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT offers_entry_source_check CHECK (entry_source IN ('AI', 'MANUAL')),
        CONSTRAINT offers_price_check CHECK (price > 0),
        CONSTRAINT offers_basis_quantity_check CHECK (price_basis_quantity > 0),
        CONSTRAINT offers_basis_unit_check CHECK (price_basis_unit IN ('g', 'kg', 'ml', 'l', 'un')),
        CONSTRAINT offers_comparison_unit_check CHECK (comparison_unit IS NULL OR comparison_unit IN ('kg', 'l', 'un')),
        CONSTRAINT offers_review_status_check CHECK (review_status IN ('PENDING', 'CONFIRMED', 'REJECTED')),
        CONSTRAINT offers_product_confirmation_check CHECK (review_status <> 'CONFIRMED' OR product_id IS NOT NULL),
        CONSTRAINT offers_extraction_confidence_check CHECK (extraction_confidence IS NULL OR extraction_confidence BETWEEN 0 AND 1),
        CONSTRAINT offers_match_confidence_check CHECK (match_confidence IS NULL OR match_confidence BETWEEN 0 AND 1),
        CONSTRAINT offers_source_page_check CHECK (source_page_number IS NULL OR source_page_number > 0)
      );

      CREATE INDEX flyers_current_idx ON flyers (status, valid_from, valid_until);
      CREATE INDEX offers_flyer_idx ON offers (flyer_id);
      CREATE INDEX offers_product_status_idx ON offers (product_id, review_status);
      CREATE INDEX offers_product_price_idx ON offers (product_id, comparison_price);
      CREATE INDEX offers_source_hash_idx ON offers (flyer_id, source_hash) WHERE source_hash IS NOT NULL;
      CREATE INDEX offers_confirmed_history_idx ON offers (product_id, created_at) WHERE review_status = 'CONFIRMED';
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS offers;
      DROP TABLE IF EXISTS flyers;
      DROP TABLE IF EXISTS products;
      DROP TABLE IF EXISTS stores;
    `);
  }
}
