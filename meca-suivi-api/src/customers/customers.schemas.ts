import { z } from 'zod';
import { emailSchema } from '../common/validation/email.schema.js';
import { vehicleIdSchema } from '../vehicles/vehicles.schemas.js';

export const customerIdSchema = z.uuid();

const customerFields = {
  lastName: z.string().trim().min(1).max(100),
  firstName: z.string().trim().min(1).max(100).nullable(),
  email: emailSchema,
  phone: z.string().trim().min(1).max(30).nullable(),
  internalNotes: z.string().trim().min(1).max(5000).nullable(),
  remindersOptOut: z.boolean(),
};

/** Champs acceptés à la modification : un champ absent reste inchangé, `null` l'efface. */
export const updateCustomerSchema = z.object(customerFields).partial();
export type UpdateCustomer = z.infer<typeof updateCustomerSchema>;

/** À la création, seuls le nom et l'email sont obligatoires. */
export const createCustomerSchema = updateCustomerSchema.required({
  lastName: true,
  email: true,
});
export type CreateCustomer = z.infer<typeof createCustomerSchema>;

export const attachVehicleSchema = z.object({ vehicleId: vehicleIdSchema });
export type AttachVehicle = z.infer<typeof attachVehicleSchema>;
