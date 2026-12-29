import { z } from 'zod';
import { normalizeLicensePlate } from './license-plate.js';

export const vehicleIdSchema = z.uuid();

const licensePlateSchema = z
  .string()
  .transform(normalizeLicensePlate)
  .pipe(z.string().min(1).max(20));

const vehicleFields = {
  licensePlate: licensePlateSchema,
  // 17 caractères, sans I, O ni Q, trop proches de 1 et 0
  vin: z
    .string()
    .transform((value) => value.replace(/\s/g, '').toUpperCase())
    .pipe(z.string().regex(/^[A-HJ-NPR-Z0-9]{17}$/, 'must be a valid VIN'))
    .nullable(),
  make: z.string().trim().min(1).max(100).nullable(),
  model: z.string().trim().min(1).max(100).nullable(),
  engine: z.string().trim().min(1).max(100).nullable(),
  firstRegistrationDate: z.iso
    .date()
    .refine(
      (value) => new Date(value) <= new Date(),
      'must not be in the future',
    )
    .nullable(),
};

/** Champs acceptés à la modification : un champ absent reste inchangé, `null` l'efface. */
export const updateVehicleSchema = z.object(vehicleFields).partial();
export type UpdateVehicle = z.infer<typeof updateVehicleSchema>;

/** À la création, seule la plaque est obligatoire. */
export const createVehicleSchema = updateVehicleSchema.required({
  licensePlate: true,
});
export type CreateVehicle = z.infer<typeof createVehicleSchema>;

export const findVehicleSchema = z.object({ licensePlate: licensePlateSchema });
export type FindVehicle = z.infer<typeof findVehicleSchema>;
