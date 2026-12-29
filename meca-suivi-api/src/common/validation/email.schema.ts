import { z } from 'zod';

/** Email enregistré en minuscules : la casse ne doit pas créer de doublon. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email());
