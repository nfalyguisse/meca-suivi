import { Injectable, NotFoundException } from '@nestjs/common';
import {
  CustomersRepository,
  type CustomerDetails,
} from './customers.repository.js';
import type { CreateCustomer, UpdateCustomer } from './customers.schemas.js';

@Injectable()
export class CustomersService {
  constructor(private readonly customers: CustomersRepository) {}

  create(garageId: string, data: CreateCustomer): Promise<CustomerDetails> {
    return this.customers.create(garageId, data);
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
    return this.customers.update(garageId, id, data);
  }

  async remove(garageId: string, id: string): Promise<void> {
    await this.findOne(garageId, id);
    await this.customers.remove(garageId, id);
  }
}
