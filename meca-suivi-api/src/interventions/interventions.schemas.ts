import { z } from 'zod';
import { pastDateSchema } from '../common/validation/past-date.schema.js';
import { maintenanceTypeIdSchema } from '../maintenance-types/maintenance-types.schemas.js';

export const interventionIdSchema = z.uuid();

const operationSchema = z.object({
  maintenanceTypeId: maintenanceTypeIdSchema,
  comment: z.string().trim().min(1).max(500).nullable().optional(),
});

const interventionFields = {
  interventionDate: pastDateSchema,
  mileage: z.int().min(0).max(5_000_000),
  description: z.string().trim().min(1).max(5000).nullable(),
  operations: z
    .array(operationSchema)
    .min(1)
    .max(50)
    .refine(
      (operations) =>
        new Set(operations.map(({ maintenanceTypeId }) => maintenanceTypeId))
          .size === operations.length,
      'must not contain the same type twice',
    ),
  /** Accepte un kilométrage incohérent, par exemple après un changement de compteur. */
  confirmMileage: z.boolean(),
};

/**
 * Champs acceptés à la modification : un champ absent reste inchangé, `null`
 * l'efface. `operations` remplace toute la liste.
 */
export const updateInterventionSchema = z.object(interventionFields).partial();
export type UpdateIntervention = z.infer<typeof updateInterventionSchema>;

export const createInterventionSchema = updateInterventionSchema.required({
  interventionDate: true,
  mileage: true,
  operations: true,
});
export type CreateIntervention = z.infer<typeof createInterventionSchema>;
