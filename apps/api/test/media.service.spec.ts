import { ConfigService } from '@nestjs/config';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterEach, describe, expect, it } from 'vitest';

import type { Environment } from '../src/config/environment';
import { FlyerEntity } from '../src/database/entities';
import { MediaService } from '../src/media/media.service';

describe('MediaService', () => {
  let root = '';

  afterEach(async () => {
    if (root) await rm(root, { recursive: true, force: true });
  });

  it('creates four non-redundant crops for a dense landscape flyer', async () => {
    root = await mkdtemp(join(tmpdir(), 'price-flyers-media-'));
    const directory = join(root, 'fixture');
    await mkdir(directory);
    const filePath = join(directory, 'original.jpg');
    await writeFile(
      filePath,
      await sharp({
        create: {
          width: 2171,
          height: 1440,
          channels: 3,
          background: '#ffffff',
        },
      })
        .jpeg()
        .toBuffer(),
    );
    const values: Partial<Environment> = {
      FILE_STORAGE_PATH: root,
      EXTRACTION_MAX_MEDIA_BYTES: 12_000_000,
      MAX_PDF_PAGES: 10,
    };
    const config = {
      get: (key: keyof Environment) => values[key],
    } as ConfigService<Environment, true>;
    const service = new MediaService(config);
    const flyer = Object.assign(new FlyerEntity(), {
      filePath,
      mimeType: 'image/jpeg',
    });

    const result = await service.prepare(flyer);

    expect(result.manifest.sourcePageCount).toBe(1);
    expect(result.manifest.items).toHaveLength(4);
    expect(result.manifest.items.every((item) => item.kind === 'crop')).toBe(
      true,
    );
    expect(result.manifest.items.every((item) => !('dataBase64' in item))).toBe(
      true,
    );
    expect(result.media.every((item) => item.dataBase64.length > 0)).toBe(true);
  });
});
