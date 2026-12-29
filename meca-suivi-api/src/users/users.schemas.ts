import { z } from 'zod';
import { emailSchema } from '../common/validation/email.schema.js';
import { UserRole } from '../generated/prisma/enums.js';

export const userIdSchema = z.uuid();

const profileFields = {
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: emailSchema,
  role: z.enum(UserRole),
};

export const createUserSchema = z.object({
  ...profileFields,
  password: z.string().min(12).max(128),
});
export type CreateUser = z.infer<typeof createUserSchema>;

/** Le mot de passe n'est pas modifiable ici : il aura sa propre route. */
export const updateUserSchema = z
  .object({ ...profileFields, active: z.boolean() })
  .partial();
export type UpdateUser = z.infer<typeof updateUserSchema>;
