import { z } from 'zod';

/** Date sans heure (AAAA-MM-JJ), au plus tard aujourd'hui. */
export const pastDateSchema = z.iso
  .date()
  .refine(
    (value) => new Date(value) <= new Date(),
    'must not be in the future',
  );
