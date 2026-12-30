import { z } from 'zod';

export const maintenanceTypeIdSchema = z.uuid();

const maintenanceTypeFields = {
  label: z.string().trim().min(1).max(100),
  defaultIntervalMonths: z.int().min(1).max(240).nullable(),
  defaultIntervalKm: z.int().min(1).max(1_000_000).nullable(),
};

/** Champs acceptés à la modification : un champ absent reste inchangé, `null` l'efface. */
export const updateMaintenanceTypeSchema = z
  .object(maintenanceTypeFields)
  .partial();
export type UpdateMaintenanceType = z.infer<typeof updateMaintenanceTypeSchema>;

/** À la création, seul le nom est obligatoire : certains entretiens n'ont pas d'échéance. */
export const createMaintenanceTypeSchema = updateMaintenanceTypeSchema.required(
  { label: true },
);
export type CreateMaintenanceType = z.infer<typeof createMaintenanceTypeSchema>;
