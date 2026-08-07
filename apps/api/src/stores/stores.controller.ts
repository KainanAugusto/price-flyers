import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';

import { CreateStoreDto, UpdateStoreDto } from './store.dto';
import { StoresService } from './stores.service';

@Controller('stores')
export class StoresController {
  constructor(private readonly stores: StoresService) {}

  @Get()
  list() {
    return this.stores.list();
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.stores.get(id);
  }

  @Post()
  create(@Body() input: CreateStoreDto) {
    return this.stores.create(input);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() input: UpdateStoreDto) {
    return this.stores.update(id, input);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string) {
    return this.stores.remove(id);
  }
}
