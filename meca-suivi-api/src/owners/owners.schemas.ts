import { z } from 'zod';
import { emailSchema } from '../common/validation/email.schema.js';

export const ownerIdentitySchema = z.object({
  email: emailSchema,
  lastName: z.string().trim().min(1).max(100),
  firstName: z.string().trim().min(1).max(100).nullable().default(null),
});
export type OwnerIdentity = z.infer<typeof ownerIdentitySchema>;
