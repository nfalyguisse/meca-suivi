import { Injectable } from '@nestjs/common';
import type { MaintenanceTypeDetails } from '../maintenance-types/maintenance-types.repository.js';
import { MaintenanceTypesService } from '../maintenance-types/maintenance-types.service.js';
import {
  MaintenanceRulesRepository,
  type TypeWithRule,
} from './maintenance-rules.repository.js';
import {
  DEFAULT_REMINDER_LEAD_DAYS,
  type MaintenanceRuleSettings,
} from './maintenance-rules.schemas.js';

/** Règle réellement appliquée par le garage à un type d'entretien. */
export interface AppliedMaintenanceRule extends MaintenanceRuleSettings {
  maintenanceType: Pick<MaintenanceTypeDetails, 'id' | 'label' | 'shared'>;
  /**
   * `GARAGE` : règle du garage. `DEFAULT` : intervalles conseillés du type.
   * `NONE` : aucun intervalle, donc aucune échéance.
   */
  source: 'GARAGE' | 'DEFAULT' | 'NONE';
}

@Injectable()
export class MaintenanceRulesService {
  constructor(
    private readonly rules: MaintenanceRulesRepository,
    private readonly types: MaintenanceTypesService,
  ) {}

  async findAll(garageId: string): Promise<AppliedMaintenanceRule[]> {
    const types = await this.rules.findAll(garageId);
    return types.map(toAppliedRule);
  }

  /** `created` distingue une nouvelle règle d'une règle remplacée. */
  async save(
    garageId: string,
    maintenanceTypeId: string,
    settings: MaintenanceRuleSettings,
  ): Promise<{ rule: AppliedMaintenanceRule; created: boolean }> {
    const type = await this.types.findOne(garageId, maintenanceTypeId);
    const created = await this.rules.save(
      garageId,
      maintenanceTypeId,
      settings,
    );
    return { rule: toAppliedRule({ type, rule: settings }), created };
  }

  /** Revient aux valeurs par défaut du type, même s'il n'y avait pas de règle. */
  async reset(garageId: string, maintenanceTypeId: string): Promise<void> {
    await this.types.findOne(garageId, maintenanceTypeId);
    await this.rules.remove(garageId, maintenanceTypeId);
  }
}

// La règle du garage remplace toutes les valeurs par défaut, sans les mélanger
function toAppliedRule({ type, rule }: TypeWithRule): AppliedMaintenanceRule {
  const { id, label, shared } = type;
  const settings = rule ?? {
    intervalMonths: type.defaultIntervalMonths,
    intervalKm: type.defaultIntervalKm,
    reminderLeadDays: DEFAULT_REMINDER_LEAD_DAYS,
    active: true,
  };
  const hasInterval =
    settings.intervalMonths !== null || settings.intervalKm !== null;
  return {
    maintenanceType: { id, label, shared },
    ...settings,
    source: rule ? 'GARAGE' : hasInterval ? 'DEFAULT' : 'NONE',
  };
}
