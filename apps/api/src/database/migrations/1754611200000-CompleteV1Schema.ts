import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CompleteV1Schema1754611200000 implements MigrationInterface {
  name = 'CompleteV1Schema1754611200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE flyers
        ADD COLUMN extracted_store_name TEXT,
        ADD COLUMN page_count INTEGER,
        ADD COLUMN extraction_warnings JSONB;

      ALTER TABLE flyers
        ADD CONSTRAINT flyers_page_count_check CHECK (page_count IS NULL OR page_count > 0);

      ALTER TABLE offers
        ADD COLUMN raw_text TEXT,
        ADD COLUMN raw_package_quantity NUMERIC(12, 3),
        ADD COLUMN raw_package_unit TEXT,
        ADD COLUMN raw_package_type TEXT NOT NULL DEFAULT 'unknown',
        ADD COLUMN warnings JSONB;

      ALTER TABLE offers
        ADD CONSTRAINT offers_raw_package_quantity_check CHECK (raw_package_quantity IS NULL OR raw_package_quantity > 0),
        ADD CONSTRAINT offers_raw_package_unit_check CHECK (raw_package_unit IS NULL OR raw_package_unit IN ('g', 'kg', 'ml', 'l', 'un')),
        ADD CONSTRAINT offers_raw_package_type_check CHECK (raw_package_type IN ('package', 'bulk', 'unknown'));

      CREATE INDEX products_name_search_idx ON products (normalized_name);
      CREATE INDEX stores_name_search_idx ON stores (normalized_key);
      CREATE INDEX flyers_created_at_idx ON flyers (created_at DESC);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS flyers_created_at_idx;
      DROP INDEX IF EXISTS stores_name_search_idx;
      DROP INDEX IF EXISTS products_name_search_idx;

      ALTER TABLE offers
        DROP COLUMN IF EXISTS warnings,
        DROP COLUMN IF EXISTS raw_package_type,
        DROP COLUMN IF EXISTS raw_package_unit,
        DROP COLUMN IF EXISTS raw_package_quantity,
        DROP COLUMN IF EXISTS raw_text;

      ALTER TABLE flyers
        DROP COLUMN IF EXISTS extraction_warnings,
        DROP COLUMN IF EXISTS page_count,
        DROP COLUMN IF EXISTS extracted_store_name;
    `);
  }
}
