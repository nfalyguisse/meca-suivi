import { z } from 'zod';
import { emailSchema } from '../common/validation/email.schema.js';
import { createGarageSchema } from '../garages/garages.schemas.js';
import { createUserSchema } from '../users/users.schemas.js';

/** Le rôle n'est pas demandé : celui qui inscrit un garage en est le gérant. */
export const signupSchema = z.object({
  garage: createGarageSchema,
  user: createUserSchema.omit({ role: true }),
});
export type Signup = z.infer<typeof signupSchema>;

// Longueur minimale non contrôlée ici : elle ne concerne que la création
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});
export type Login = z.infer<typeof loginSchema>;
