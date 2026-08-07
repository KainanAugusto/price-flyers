import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileInterceptor } from '@nestjs/platform-express';

import type { Environment } from '../config/environment';
import { MediaService } from '../media/media.service';
import {
  OfferInputDto,
  ReviewOfferDto,
  UpdateFlyerDto,
  UploadFlyerDto,
} from './flyer.dto';
import { FlyersService } from './flyers.service';

@Controller()
export class FlyersController {
  constructor(
    private readonly flyers: FlyersService,
    private readonly media: MediaService,
    private readonly config: ConfigService<Environment, true>,
  ) {}

  @Get('flyers')
  list() {
    return this.flyers.list();
  }

  @Post('flyers')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { files: 1, fileSize: 20 * 1024 * 1024 },
    }),
  )
  upload(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() input: UploadFlyerDto,
  ) {
    const maxBytes =
      this.config.get('MAX_UPLOAD_MB', { infer: true }) * 1024 * 1024;
    if (file && file.size > maxBytes) {
      throw new BadRequestException(
        `Arquivo acima do limite de ${this.config.get('MAX_UPLOAD_MB', { infer: true })} MB.`,
      );
    }
    return this.flyers.upload(file, input);
  }

  @Get('flyers/:id')
  detail(@Param('id') id: string) {
    return this.flyers.detail(id);
  }

  @Patch('flyers/:id')
  update(@Param('id') id: string, @Body() input: UpdateFlyerDto) {
    return this.flyers.update(id, input);
  }

  @Post('flyers/:id/extract')
  extract(@Param('id') id: string) {
    return this.flyers.extract(id);
  }

  @Post('flyers/:id/offers')
  addOffer(@Param('id') id: string, @Body() input: OfferInputDto) {
    return this.flyers.addManualOffer(id, input);
  }

  @Post('flyers/:id/confirm')
  confirm(@Param('id') id: string) {
    return this.flyers.confirm(id);
  }

  @Post('flyers/:id/reopen')
  reopen(@Param('id') id: string) {
    return this.flyers.reopen(id);
  }

  @Get('flyers/:id/file')
  @Header('Cache-Control', 'private, max-age=3600')
  async original(@Param('id') id: string) {
    const flyer = await this.flyers.getEntity(id);
    return new StreamableFile(await this.media.read(flyer.filePath), {
      type: flyer.mimeType,
      disposition: `inline; filename*=UTF-8''${encodeURIComponent(flyer.originalFilename)}`,
    });
  }

  @Get('flyers/:id/media/:mediaId')
  @Header('Cache-Control', 'private, max-age=86400')
  async derivative(@Param('id') id: string, @Param('mediaId') mediaId: string) {
    const flyer = await this.flyers.getEntity(id);
    return new StreamableFile(
      await this.media.read(this.media.mediaPath(flyer, mediaId)),
      {
        type: 'image/jpeg',
      },
    );
  }

  @Patch('offers/:id')
  reviewOffer(@Param('id') id: string, @Body() input: ReviewOfferDto) {
    return this.flyers.reviewOffer(id, input);
  }

  @Delete('offers/:id')
  @HttpCode(204)
  removeOffer(@Param('id') id: string) {
    return this.flyers.removeOffer(id);
  }

  @Delete('flyers/:id')
  @HttpCode(204)
  remove(@Param('id') id: string) {
    return this.flyers.remove(id);
  }
}
