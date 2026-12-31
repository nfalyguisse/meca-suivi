import { z } from 'zod';

export const watchPointIdSchema = z.uuid();

const description = z.string().trim().min(1).max(1000);

export const createWatchPointSchema = z.object({ description });
export type CreateWatchPoint = z.infer<typeof createWatchPointSchema>;

/** Un champ absent reste inchangé. La date de résolution est fixée par l'API. */
export const updateWatchPointSchema = z
  .object({ description, resolved: z.boolean() })
  .partial();
export type UpdateWatchPoint = z.infer<typeof updateWatchPointSchema>;
