import { z } from 'zod';
import { emailSchema } from '../common/validation/email.schema.js';

export const garageIdSchema = z.uuid();

const garageFields = {
  name: z.string().trim().min(1).max(200),
  // Les espaces de saisie sont retirés : « 123 456 789 00012 » est accepté
  siret: z
    .string()
    .transform((value) => value.replace(/\s/g, ''))
    .pipe(z.string().regex(/^\d{14}$/, 'must contain 14 digits'))
    .nullable(),
  address: z.string().trim().min(1).max(300).nullable(),
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{5}$/, 'must contain 5 digits')
    .nullable(),
  city: z.string().trim().min(1).max(200).nullable(),
  phone: z.string().trim().min(1).max(30).nullable(),
  email: emailSchema.nullable(),
};

/** Champs acceptés à la modification : un champ absent reste inchangé, `null` l'efface. */
export const updateGarageSchema = z.object(garageFields).partial();
export type UpdateGarage = z.infer<typeof updateGarageSchema>;

/** À l'inscription, seul le nom est obligatoire. */
export const createGarageSchema = updateGarageSchema.required({ name: true });
export type CreateGarage = z.infer<typeof createGarageSchema>;
