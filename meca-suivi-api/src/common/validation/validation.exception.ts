import {
  BadRequestException,
  type StandardSchemaValidationPipeOptions,
} from '@nestjs/common';

type Issues = Parameters<
  NonNullable<StandardSchemaValidationPipeOptions['exceptionFactory']>
>[0];

/** Données reçues invalides, avec le chemin des champs à corriger. */
export class ValidationException extends BadRequestException {
  readonly fields: string[];
  /** Raison technique de chaque refus, réservée aux logs. */
  readonly details: string;

  constructor(issues: Issues) {
    super('Certaines données sont invalides.', {
      errorCode: 'VALIDATION_ERROR',
    });
    this.details = issues
      .map((issue) => `${toFieldPath(issue)}: ${issue.message}`)
      .join('; ');
    this.fields = [...new Set(issues.map(toFieldPath).filter(Boolean))];
  }
}

function toFieldPath(issue: Issues[number]): string {
  return (issue.path ?? [])
    .map((segment) =>
      String(typeof segment === 'object' ? segment.key : segment),
    )
    .join('.');
}
