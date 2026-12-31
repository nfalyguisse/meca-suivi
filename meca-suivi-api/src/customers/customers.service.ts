import { Injectable, NotFoundException } from '@nestjs/common';
import { rejectDuplicate } from '../prisma/prisma-error.js';
import {
  CustomersRepository,
  type CustomerDetails,
} from './customers.repository.js';
import type { CreateCustomer, UpdateCustomer } from './customers.schemas.js';

const DUPLICATES = {
  customers_garage_id_email_key: {
    errorCode: 'CUSTOMER_ALREADY_EXISTS',
    message: 'Un client avec cet email existe déjà dans votre garage.',
  },
};

@Injectable()
export class CustomersService {
  constructor(private readonly customers: CustomersRepository) {}

  create(garageId: string, data: CreateCustomer): Promise<CustomerDetails> {
    return rejectDuplicate(this.customers.create(garageId, data), DUPLICATES);
  }

  findAll(garageId: string): Promise<CustomerDetails[]> {
    return this.customers.findAll(garageId);
  }

  async findOne(garageId: string, id: string): Promise<CustomerDetails> {
    const customer = await this.customers.findOne(garageId, id);
    if (!customer) {
      throw new NotFoundException('Ce client est introuvable.', {
        errorCode: 'CUSTOMER_NOT_FOUND',
      });
    }
    return customer;
  }

  async update(
    garageId: string,
    id: string,
    data: UpdateCustomer,
  ): Promise<CustomerDetails> {
    await this.findOne(garageId, id);
    return rejectDuplicate(
      this.customers.update(garageId, id, data),
      DUPLICATES,
    );
  }

  async remove(garageId: string, id: string): Promise<void> {
    await this.findOne(garageId, id);
    await this.customers.remove(garageId, id);
  }
}
