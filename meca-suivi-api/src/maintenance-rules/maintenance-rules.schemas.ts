import { z } from 'zod';

export const DEFAULT_REMINDER_LEAD_DAYS = 30;

/** Règle complète : un champ absent prend sa valeur par défaut, pas l'ancienne valeur. */
export const maintenanceRuleSchema = z
  .object({
    intervalMonths: z.int().min(1).max(240).nullable().default(null),
    intervalKm: z.int().min(1).max(1_000_000).nullable().default(null),
    reminderLeadDays: z
      .int()
      .min(0)
      .max(365)
      .default(DEFAULT_REMINDER_LEAD_DAYS),
    active: z.boolean().default(true),
  })
  .superRefine(({ intervalMonths, intervalKm }, context) => {
    if (intervalMonths === null && intervalKm === null) {
      for (const field of ['intervalMonths', 'intervalKm']) {
        context.addIssue({
          code: 'custom',
          path: [field],
          message: 'Au moins un intervalle est obligatoire',
        });
      }
    }
  });
export type MaintenanceRuleSettings = z.infer<typeof maintenanceRuleSchema>;
