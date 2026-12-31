import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import {
  toMaintenanceTypeDetails,
  typeOrder,
  typeSelect,
  visibleTo,
  type MaintenanceTypeDetails,
} from '../maintenance-types/maintenance-types.repository.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { MaintenanceRuleSettings } from './maintenance-rules.schemas.js';

const ruleSelect = {
  intervalMonths: true,
  intervalKm: true,
  reminderLeadDays: true,
  active: true,
} satisfies Prisma.MaintenanceRuleSelect;

export interface TypeWithRule {
  type: MaintenanceTypeDetails;
  /** `null` si le garage garde les valeurs par défaut. */
  rule: MaintenanceRuleSettings | null;
}

@Injectable()
export class MaintenanceRulesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Chaque type visible par le garage, avec sa règle s'il en a défini une. */
  async findAll(garageId: string): Promise<TypeWithRule[]> {
    const types = await this.prisma.maintenanceType.findMany({
      where: visibleTo(garageId),
      orderBy: typeOrder,
      select: {
        ...typeSelect,
        maintenanceRules: { where: { garageId }, select: ruleSelect },
      },
    });
    return types.map(({ maintenanceRules, ...type }) => ({
      type: toMaintenanceTypeDetails(type),
      rule: maintenanceRules[0] ?? null,
    }));
  }

  /** Crée ou remplace la règle. Renvoie `true` si elle vient d'être créée. */
  async save(
    garageId: string,
    maintenanceTypeId: string,
    settings: MaintenanceRuleSettings,
  ): Promise<boolean> {
    // La base tranche : une seule de plusieurs requêtes simultanées crée la règle
    const { count } = await this.prisma.maintenanceRule.createMany({
      data: { ...settings, garageId, maintenanceTypeId },
      skipDuplicates: true,
    });
    if (count === 1) {
      return true;
    }
    // `upsert` au cas où la règle serait supprimée entre les deux requêtes
    await this.prisma.maintenanceRule.upsert({
      where: {
        garageId_maintenanceTypeId: { garageId, maintenanceTypeId },
      },
      create: { ...settings, garageId, maintenanceTypeId },
      update: settings,
    });
    return false;
  }

  async remove(garageId: string, maintenanceTypeId: string): Promise<void> {
    await this.prisma.maintenanceRule.deleteMany({
      where: { garageId, maintenanceTypeId },
    });
  }
}
