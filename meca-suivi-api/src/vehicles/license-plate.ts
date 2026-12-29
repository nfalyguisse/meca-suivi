// Format actuel, depuis 2009 : AA-123-BB
const CURRENT_FORMAT = /^([A-Z]{2})(\d{3})([A-Z]{2})$/;
// Ancien format, avec le département à la fin : 123 ABC 75, 12 AB 2A, 1 A 971
const FORMER_FORMAT = /^(\d{1,4})([A-Z]{1,3})(\d{2,3}|2[AB])$/;

/**
 * Donne une seule écriture à une plaque, pour qu'un véhicule n'existe pas en
 * double. Aucun format n'est refusé : une plaque inconnue, par exemple
 * étrangère, est gardée en majuscules et sans séparateur.
 */
export function normalizeLicensePlate(value: string): string {
  const compact = value.toUpperCase().replace(/[^\p{L}\p{N}]/gu, '');

  return compact
    .replace(CURRENT_FORMAT, '$1-$2-$3')
    .replace(FORMER_FORMAT, '$1 $2 $3');
}
