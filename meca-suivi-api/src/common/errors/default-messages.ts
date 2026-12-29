import { HttpStatus } from '@nestjs/common';

const INTERNAL_ERROR_MESSAGE =
  'Une erreur est survenue. Veuillez réessayer plus tard.';

const MESSAGES: Partial<Record<number, string>> = {
  [HttpStatus.BAD_REQUEST]: 'La requête est invalide.',
  [HttpStatus.UNAUTHORIZED]: 'Vous devez être connecté.',
  [HttpStatus.FORBIDDEN]: "Vous n'avez pas accès à cette ressource.",
  [HttpStatus.NOT_FOUND]: 'Élément introuvable.',
  [HttpStatus.CONFLICT]: "L'action est impossible dans l'état actuel.",
  [HttpStatus.PAYLOAD_TOO_LARGE]:
    'Les données envoyées sont trop volumineuses.',
  [HttpStatus.TOO_MANY_REQUESTS]:
    'Trop de tentatives. Veuillez réessayer plus tard.',
};

/** Message affichable pour une erreur qui n'a pas de message écrit par nous. */
export function getDefaultMessage(statusCode: number): string {
  if (statusCode >= 500) {
    return INTERNAL_ERROR_MESSAGE;
  }
  return MESSAGES[statusCode] ?? "La demande n'a pas pu être traitée.";
}
