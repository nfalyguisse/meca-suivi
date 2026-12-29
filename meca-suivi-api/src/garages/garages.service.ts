import { Injectable, NotFoundException } from '@nestjs/common';
import { rejectDuplicate } from '../prisma/prisma-error.js';
import { GaragesRepository, type GarageDetails } from './garages.repository.js';
import type { CreateGarage, UpdateGarage } from './garages.schemas.js';

const DUPLICATES = {
  garages_siret_key: {
    errorCode: 'SIRET_ALREADY_EXISTS',
    message: 'Un garage utilise déjà ce SIRET.',
  },
};

@Injectable()
export class GaragesService {
  constructor(private readonly garages: GaragesRepository) {}

  create(data: CreateGarage): Promise<GarageDetails> {
    return rejectDuplicate(this.garages.create(data), DUPLICATES);
  }

  async findOne(id: string): Promise<GarageDetails> {
    const garage = await this.garages.findById(id);
    if (!garage) {
      throw new NotFoundException('Ce garage est introuvable.', {
        errorCode: 'GARAGE_NOT_FOUND',
      });
    }
    return garage;
  }

  async update(id: string, data: UpdateGarage): Promise<GarageDetails> {
    await this.findOne(id);
    return rejectDuplicate(this.garages.update(id, data), DUPLICATES);
  }
}
