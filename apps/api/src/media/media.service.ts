import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { MediaManifest, PreparedMedia } from '@price-flyers/contracts';
import { execFile } from 'node:child_process';
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';

import type { Environment } from '../config/environment';
import type { FlyerEntity } from '../database/entities';
import { detectSupportedDocument } from './file-signature';
import { planMediaRegions } from './media-planner';

const executeFile = promisify(execFile);

@Injectable()
export class MediaService {
  private readonly root: string;

  constructor(private readonly config: ConfigService<Environment, true>) {
    this.root = resolve(config.get('FILE_STORAGE_PATH', { infer: true }));
  }

  async storeOriginal(buffer: Buffer, originalName: string) {
    const detected = detectSupportedDocument(buffer);
    if (!detected) {
      throw new BadRequestException(
        'Formato inválido. Use JPEG, PNG, WebP ou PDF.',
      );
    }
    const crypto = await import('node:crypto');
    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const directory = join(this.root, sha256);
    const filePath = join(directory, `original.${detected.extension}`);
    await mkdir(directory, { recursive: true });
    await writeFile(filePath, buffer, { flag: 'wx' }).catch(
      (error: unknown) => {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      },
    );
    return {
      sha256,
      filePath,
      mimeType: detected.mimeType,
      originalFilename: basename(originalName),
    };
  }

  async removeFlyerFiles(filePath: string): Promise<void> {
    const directory = dirname(this.assertSafePath(filePath));
    await rm(directory, { recursive: true, force: true });
  }

  assertSafePath(filePath: string): string {
    const target = resolve(filePath);
    if (target !== this.root && !target.startsWith(`${this.root}${sep}`)) {
      throw new BadRequestException('Caminho de arquivo inválido.');
    }
    return target;
  }

  read(filePath: string): Promise<Buffer> {
    return readFile(this.assertSafePath(filePath));
  }

  mediaPath(flyer: FlyerEntity, mediaId: string): string {
    if (!/^[a-z0-9-]+$/.test(mediaId))
      throw new BadRequestException('Mídia inválida.');
    return this.assertSafePath(
      join(dirname(flyer.filePath), 'derivatives', `${mediaId}.jpg`),
    );
  }

  async prepare(flyer: FlyerEntity): Promise<{
    manifest: MediaManifest;
    media: PreparedMedia[];
  }> {
    const pages = await this.rasterizePages(flyer);
    const derivatives = join(dirname(flyer.filePath), 'derivatives');
    await rm(derivatives, { recursive: true, force: true });
    await mkdir(derivatives, { recursive: true });

    const media: PreparedMedia[] = [];
    for (const [pageIndex, pageBuffer] of pages.entries()) {
      const normalizedBuffer = await sharp(pageBuffer, {
        limitInputPixels: 40_000_000,
      })
        .rotate()
        .flatten({ background: '#ffffff' })
        .jpeg({ quality: 92, mozjpeg: true })
        .toBuffer();
      const metadata = await sharp(normalizedBuffer).metadata();
      if (!metadata.width || !metadata.height) {
        throw new BadRequestException(
          'Não foi possível ler as dimensões da página.',
        );
      }
      const regions = planMediaRegions(metadata.width, metadata.height);
      for (const [regionIndex, region] of regions.entries()) {
        const mediaId =
          region.kind === 'page'
            ? `page-${pageIndex + 1}`
            : `page-${pageIndex + 1}-crop-${regionIndex + 1}`;
        const output = await sharp(normalizedBuffer)
          .extract({
            left: region.x,
            top: region.y,
            width: region.width,
            height: region.height,
          })
          .jpeg({ quality: 86, mozjpeg: true })
          .toBuffer();
        await writeFile(join(derivatives, `${mediaId}.jpg`), output);
        media.push({
          mediaId,
          pageNumber: pageIndex + 1,
          kind: region.kind,
          mimeType: 'image/jpeg',
          width: region.width,
          height: region.height,
          byteLength: output.byteLength,
          pageRegion: {
            x: region.x,
            y: region.y,
            width: region.width,
            height: region.height,
          },
          dataBase64: output.toString('base64'),
        });
      }
    }

    const totalBytes = media.reduce(
      (total, item) => total + item.byteLength,
      0,
    );
    const maxBytes = this.config.get('EXTRACTION_MAX_MEDIA_BYTES', {
      infer: true,
    });
    if (totalBytes > maxBytes) {
      throw new BadRequestException(
        `O material preparado excede o limite de uma requisição (${totalBytes}/${maxBytes} bytes).`,
      );
    }
    return {
      manifest: {
        version: '1.0',
        sourcePageCount: pages.length,
        totalBytes,
        items: media.map((item) => ({
          mediaId: item.mediaId,
          pageNumber: item.pageNumber,
          kind: item.kind,
          mimeType: item.mimeType,
          width: item.width,
          height: item.height,
          byteLength: item.byteLength,
          pageRegion: item.pageRegion,
        })),
      },
      media,
    };
  }

  private async rasterizePages(flyer: FlyerEntity): Promise<Buffer[]> {
    if (flyer.mimeType !== 'application/pdf')
      return [await readFile(flyer.filePath)];
    const temporary = await mkdtemp(join(tmpdir(), 'price-flyers-'));
    try {
      const { stdout } = await executeFile('pdfinfo', [flyer.filePath], {
        timeout: 30_000,
      });
      const match = /^Pages:\s+(\d+)$/m.exec(stdout);
      const pages = match ? Number(match[1]) : 0;
      const maxPages = this.config.get('MAX_PDF_PAGES', { infer: true });
      if (!pages || pages > maxPages) {
        throw new BadRequestException(
          `O PDF deve ter entre 1 e ${maxPages} páginas.`,
        );
      }
      const prefix = join(temporary, 'page');
      await executeFile(
        'pdftoppm',
        [
          '-jpeg',
          '-r',
          '170',
          '-f',
          '1',
          '-l',
          String(pages),
          flyer.filePath,
          prefix,
        ],
        {
          timeout: 120_000,
          maxBuffer: 2_000_000,
        },
      );
      const files = (await readdir(temporary))
        .filter((name) => name.endsWith('.jpg'))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      return Promise.all(files.map((name) => readFile(join(temporary, name))));
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException(
        'Falha ao processar o PDF com Poppler.',
      );
    } finally {
      await rm(temporary, { recursive: true, force: true });
    }
  }
}
