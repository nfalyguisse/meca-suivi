import { z } from 'zod';

export const maintenanceTypeIdSchema = z.uuid();

/** Un garage choisit seulement le nom : les intervalles se règlent dans sa règle. */
export const maintenanceTypeSchema = z.object({
  label: z.string().trim().min(1).max(100),
});
export type MaintenanceTypeData = z.infer<typeof maintenanceTypeSchema>;
