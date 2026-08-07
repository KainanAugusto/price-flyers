import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';

import { buildStoreKey } from '../common/text';
import { StoreEntity } from '../database/entities';
import type { CreateStoreDto, UpdateStoreDto } from './store.dto';

@Injectable()
export class StoresService {
  constructor(
    @InjectRepository(StoreEntity)
    private readonly stores: Repository<StoreEntity>,
  ) {}

  list(): Promise<StoreEntity[]> {
    return this.stores.find({ order: { name: 'ASC', city: 'ASC' } });
  }

  async get(id: string): Promise<StoreEntity> {
    const store = await this.stores.findOneBy({ id });
    if (!store) throw new NotFoundException('Mercado não encontrado.');
    return store;
  }

  async create(input: CreateStoreDto): Promise<StoreEntity> {
    const store = this.stores.create({
      name: input.name,
      branch: input.branch || null,
      city: input.city || null,
      normalizedKey: buildStoreKey(input),
    });
    try {
      return await this.stores.save(store);
    } catch (error) {
      if (error instanceof QueryFailedError) {
        throw new ConflictException('Este mercado/filial já está cadastrado.');
      }
      throw error;
    }
  }

  async update(id: string, input: UpdateStoreDto): Promise<StoreEntity> {
    const store = await this.get(id);
    store.name = input.name ?? store.name;
    store.branch =
      input.branch === undefined ? store.branch : input.branch || null;
    store.city = input.city === undefined ? store.city : input.city || null;
    store.normalizedKey = buildStoreKey(store);
    store.updatedAt = new Date();
    try {
      return await this.stores.save(store);
    } catch (error) {
      if (error instanceof QueryFailedError) {
        throw new ConflictException('Este mercado/filial já está cadastrado.');
      }
      throw error;
    }
  }

  async remove(id: string): Promise<void> {
    const store = await this.get(id);
    try {
      await this.stores.remove(store);
    } catch (error) {
      if (error instanceof QueryFailedError) {
        throw new ConflictException(
          'O mercado possui folhetos e não pode ser removido.',
        );
      }
      throw error;
    }
  }
}
