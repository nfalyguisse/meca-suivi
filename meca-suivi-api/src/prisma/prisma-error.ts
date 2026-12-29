import {
  ConflictException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';

interface DatabaseCause {
  originalCode?: string;
  constraint?: { index?: string };
}

interface DuplicateError {
  errorCode: string;
  message: string;
}

// Code PostgreSQL d'une suppression bloquée par une clé étrangère RESTRICT
const RESTRICT_VIOLATION = '23001';

/**
 * Remplace l'erreur générique de doublon par un message précis, selon la
 * contrainte de la base en cause. La base garantit l'unicité, même si deux
 * demandes arrivent en même temps.
 */
export async function rejectDuplicate<T>(
  operation: Promise<T>,
  errorsByConstraint: Record<string, DuplicateError>,
): Promise<T> {
  try {
    return await operation;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      const constraint = getDatabaseCause(error)?.constraint?.index ?? '';
      const duplicate = errorsByConstraint[constraint];
      if (duplicate) {
        throw new ConflictException(duplicate.message, {
          errorCode: duplicate.errorCode,
          cause: error,
        });
      }
    }
    throw error;
  }
}

/**
 * Traduit les erreurs de la base que l'utilisateur peut provoquer.
 * Les autres révèlent un défaut de l'API : elles restent des erreurs 500.
 */
export function toHttpException(error: unknown): HttpException | undefined {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return undefined;
  }
  if (getDatabaseCause(error)?.originalCode === RESTRICT_VIOLATION) {
    return new ConflictException(
      'Cet élément est utilisé ailleurs : il ne peut pas être supprimé.',
      {
        errorCode: 'RESOURCE_IN_USE',
        cause: error,
      },
    );
  }
  switch (error.code) {
    case 'P2002':
      return new ConflictException('Cet élément existe déjà.', {
        errorCode: 'ALREADY_EXISTS',
        cause: error,
      });
    case 'P2003':
      return new ConflictException("Un élément lié n'existe pas ou plus.", {
        errorCode: 'RELATED_RESOURCE_NOT_FOUND',
        cause: error,
      });
    case 'P2025':
      return new NotFoundException('Not found', { cause: error });
    default:
      return undefined;
  }
}

function getDatabaseCause(
  error: Prisma.PrismaClientKnownRequestError,
): DatabaseCause | undefined {
  const adapterError = error.meta?.driverAdapterError as
    { cause?: DatabaseCause } | undefined;
  return adapterError?.cause;
}
