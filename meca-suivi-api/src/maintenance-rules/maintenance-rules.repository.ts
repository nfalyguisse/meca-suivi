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

  save(
    garageId: string,
    maintenanceTypeId: string,
    settings: MaintenanceRuleSettings,
  ): Promise<MaintenanceRuleSettings> {
    return this.prisma.maintenanceRule.upsert({
      where: {
        garageId_maintenanceTypeId: { garageId, maintenanceTypeId },
      },
      create: { ...settings, garageId, maintenanceTypeId },
      update: settings,
      select: ruleSelect,
    });
  }

  async remove(garageId: string, maintenanceTypeId: string): Promise<void> {
    await this.prisma.maintenanceRule.deleteMany({
      where: { garageId, maintenanceTypeId },
    });
  }
}
