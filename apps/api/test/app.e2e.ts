import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { mkdtemp, rm } from 'node:fs/promises';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

type Identified = { id: string };

function body<T>(text: string): T {
  return JSON.parse(text) as T;
}

describe('Price Flyers critical flow', () => {
  let app: INestApplication;
  let server: Server;
  let database: DataSource;
  let storage: string;
  let image: Buffer;

  beforeAll(async () => {
    storage = await mkdtemp(join(tmpdir(), 'price-flyers-e2e-'));
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL ??=
      'postgresql://price_flyers:change-me@localhost:55432/price_flyers';
    process.env.FILE_STORAGE_PATH = storage;
    process.env.EXTRACTION_PROVIDER = 'disabled';
    process.env.SWAGGER_ENABLED = 'false';
    const [{ AppModule }, { configureApp }, typeorm] = await Promise.all([
      import('../src/app.module'),
      import('../src/setup-app'),
      import('typeorm'),
    ]);
    app = await NestFactory.create(AppModule, { bufferLogs: true });
    configureApp(app);
    await app.init();
    server = app.getHttpServer() as Server;
    database = app.get(typeorm.DataSource);
    await database.query(
      'TRUNCATE offers, flyers, products, stores RESTART IDENTITY CASCADE',
    );
    image = await sharp({
      create: { width: 120, height: 120, channels: 3, background: '#ffffff' },
    })
      .jpeg()
      .toBuffer();
  }, 30_000);

  afterAll(async () => {
    await app?.close();
    await rm(storage, { recursive: true, force: true });
  });

  it('rejects state changes without the anti-CSRF header', async () => {
    await request(server)
      .post('/api/stores')
      .send({ name: 'Teste' })
      .expect(403);
  });

  it('supports upload, manual review, confirmation and analytics', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const future = new Date(Date.now() + 2 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const storeResponse = await request(server)
      .post('/api/stores')
      .set('x-price-flyers-request', '1')
      .send({ name: 'Mercado E2E', city: 'Fernandópolis' })
      .expect(201);
    const store = body<Identified>(storeResponse.text);

    const productResponse = await request(server)
      .post('/api/products')
      .set('x-price-flyers-request', '1')
      .send({
        name: 'Leite UHT',
        brand: 'Líder',
        packageQuantity: 1,
        packageUnit: 'l',
        packageType: 'package',
      })
      .expect(201);
    const product = body<Identified>(productResponse.text);

    const uploadResponse = await request(server)
      .post('/api/flyers')
      .set('x-price-flyers-request', '1')
      .field('storeId', store.id)
      .field('validFrom', today)
      .field('validUntil', future)
      .attach('file', image, {
        filename: 'flyer.jpg',
        contentType: 'image/jpeg',
      })
      .expect(201);
    const flyerPayload = body<Identified & Record<string, unknown>>(
      uploadResponse.text,
    );
    expect(flyerPayload.filePath).toBeUndefined();
    expect(flyerPayload.sha256).toBeUndefined();
    const flyer = flyerPayload;

    await request(server)
      .post(`/api/flyers/${flyer.id}/extract`)
      .set('x-price-flyers-request', '1')
      .expect(503);
    const draftResponse = await request(server)
      .get(`/api/flyers/${flyer.id}`)
      .expect(200);
    const draft = body<{
      extractionAttemptCount: number;
      providerRequestCount: number;
    }>(draftResponse.text);
    expect(draft.extractionAttemptCount).toBe(0);
    expect(draft.providerRequestCount).toBe(0);

    const offerResponse = await request(server)
      .post(`/api/flyers/${flyer.id}/offers`)
      .set('x-price-flyers-request', '1')
      .send({
        rawName: 'Leite UHT Líder 1L',
        rawBrand: 'Líder',
        rawPackageQuantity: 1,
        rawPackageUnit: 'l',
        rawPackageType: 'package',
        price: 4.78,
        priceBasisQuantity: 1,
        priceBasisUnit: 'un',
        requiresClub: false,
        productId: product.id,
      })
      .expect(201);
    const offer = body<Identified>(offerResponse.text);

    await request(server)
      .patch(`/api/offers/${offer.id}`)
      .set('x-price-flyers-request', '1')
      .send({
        rawName: 'Leite UHT Líder 1L',
        rawBrand: 'Líder',
        rawPackageQuantity: 1,
        rawPackageUnit: 'l',
        rawPackageType: 'package',
        price: 4.78,
        priceBasisQuantity: 1,
        priceBasisUnit: 'un',
        requiresClub: false,
        productId: product.id,
        reviewStatus: 'CONFIRMED',
      })
      .expect(200);
    await request(server)
      .post(`/api/flyers/${flyer.id}/confirm`)
      .set('x-price-flyers-request', '1')
      .expect(201);

    const dashboardResponse = await request(server)
      .get('/api/dashboard')
      .expect(200);
    const dashboard = body<{ currentOffers: unknown[] }>(
      dashboardResponse.text,
    );
    expect(dashboard.currentOffers).toHaveLength(1);

    await database.query(
      `
        WITH historical_flyers AS (
          INSERT INTO flyers (
            store_id, original_filename, mime_type, file_path, sha256,
            valid_from, valid_until, status, confirmed_at
          )
          SELECT
            $1, 'historical-' || day || '.jpg', 'image/jpeg',
            '/tmp/historical-' || day || '.jpg',
            md5(day::text) || md5(day::text),
            CURRENT_DATE - day, CURRENT_DATE - day, 'CONFIRMED', NOW()
          FROM generate_series(1, 6) AS day
          RETURNING id
        )
        INSERT INTO offers (
          flyer_id, product_id, entry_source, raw_name, price,
          price_basis_quantity, price_basis_unit, comparison_price,
          comparison_unit, review_status
        )
        SELECT id, $2, 'MANUAL', 'Leite UHT Líder 1L', 6.00,
          1, 'un', 6.00, 'un', 'CONFIRMED'
        FROM historical_flyers
      `,
      [store.id, product.id],
    );
    const productDetailResponse = await request(server)
      .get(`/api/products/${product.id}`)
      .expect(200);
    const detail = body<{
      current: Array<{
        classification: string;
        historicalAverage: number | null;
      }>;
      summary: { observations: number };
    }>(productDetailResponse.text);
    expect(detail.current).toHaveLength(1);
    expect(detail.current[0]?.classification).toBe('cheap');
    expect(detail.current[0]?.historicalAverage).toBe(6);
    expect(detail.summary.observations).toBe(7);
    await request(server).get(`/api/flyers/${flyer.id}/file`).expect(200);

    await request(server)
      .delete(`/api/flyers/${flyer.id}`)
      .set('x-price-flyers-request', '1')
      .expect(409);
    await request(server)
      .post(`/api/flyers/${flyer.id}/reopen`)
      .set('x-price-flyers-request', '1')
      .expect(201);
    await request(server)
      .post(`/api/flyers/${flyer.id}/confirm`)
      .set('x-price-flyers-request', '1')
      .expect(201);
  }, 30_000);

  it('rejects a fake image by its magic bytes', async () => {
    await request(server)
      .post('/api/flyers')
      .set('x-price-flyers-request', '1')
      .attach('file', Buffer.from('not-an-image'), {
        filename: 'fake.jpg',
        contentType: 'image/jpeg',
      })
      .expect(400);
  });
});
