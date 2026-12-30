import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateCustomer, UpdateCustomer } from './customers.schemas.js';

// Seuls ces champs sortent de l'API, et uniquement vers le garage de la fiche
const customerSelect = {
  id: true,
  lastName: true,
  firstName: true,
  email: true,
  phone: true,
  internalNotes: true,
  remindersOptOut: true,
} satisfies Prisma.CustomerSelect;

export type CustomerDetails = Prisma.CustomerGetPayload<{
  select: typeof customerSelect;
}>;

/** Chaque méthode filtre sur le garage : une fiche client est privée. */
@Injectable()
export class CustomersRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(garageId: string, data: CreateCustomer): Promise<CustomerDetails> {
    return this.prisma.customer.create({
      data: { ...data, garageId },
      select: customerSelect,
    });
  }

  findAll(garageId: string): Promise<CustomerDetails[]> {
    return this.prisma.customer.findMany({
      where: { garageId },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
      select: customerSelect,
    });
  }

  findOne(garageId: string, id: string): Promise<CustomerDetails | null> {
    return this.prisma.customer.findUnique({
      where: { id, garageId },
      select: customerSelect,
    });
  }

  update(
    garageId: string,
    id: string,
    data: UpdateCustomer,
  ): Promise<CustomerDetails> {
    return this.prisma.customer.update({
      where: { id, garageId },
      data,
      select: customerSelect,
    });
  }

  /** Efface aussi ses rattachements aux véhicules et ses relances. */
  async remove(garageId: string, id: string): Promise<void> {
    await this.prisma.customer.delete({ where: { id, garageId } });
  }
}
