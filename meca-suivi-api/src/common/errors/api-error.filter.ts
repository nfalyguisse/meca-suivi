import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { inspect } from 'node:util';
import { toHttpException } from '../../prisma/prisma-error.js';
import { getDefaultMessage } from './default-messages.js';
import { ValidationException } from '../validation/validation.exception.js';

/** Corps de toutes les réponses d'erreur de l'API. */
export interface ApiErrorBody {
  statusCode: number;
  code: string;
  message: string;
  fields?: string[];
}

// Nos codes sont en majuscules, ceux des paquets NestJS en minuscules
const OWN_ERROR_CODE = /^[A-Z][A-Z0-9_]*$/;

/**
 * Donne le même format à toutes les erreurs. Un message n'est renvoyé que s'il
 * accompagne un de nos `errorCode`, donc s'il a été écrit pour l'utilisateur. Les
 * autres sont remplacés par un message par défaut et restent dans les logs.
 */
@Catch()
export class ApiErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiErrorFilter.name);

  catch(error: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const exception = normalize(error);
    const body = toBody(exception);

    this.log(http.getRequest<Request>(), body, error);

    // Réponse déjà commencée : la couper évite de la faire passer pour complète
    if (response.headersSent) {
      response.destroy();
      return;
    }
    response.status(body.statusCode).json(body);
  }

  private log(request: Request, body: ApiErrorBody, error: unknown): void {
    // Le modèle de la route, pas l'URL : celle-ci peut contenir un token
    const route = (request.route as { path?: string } | undefined)?.path;
    const summary = `${request.method} ${route ?? '(route inconnue)'} : ${body.statusCode} ${body.code}`;

    if (body.statusCode >= 500) {
      this.logger.error(`${summary}\n${inspect(error, { depth: 6 })}`);
    } else if (error instanceof HttpException && !error.cause) {
      const reason =
        error instanceof ValidationException ? error.details : error.message;
      this.logger.debug(`${summary} : ${reason}`);
    } else {
      // Erreur technique traduite en erreur 4xx, par exemple un doublon
      this.logger.debug(`${summary}\n${inspect(error, { depth: 6 })}`);
    }
  }
}

function normalize(error: unknown): HttpException {
  if (error instanceof HttpException) {
    return error;
  }
  const databaseException = toHttpException(error);
  if (databaseException) {
    return databaseException;
  }
  if (isRequestError(error)) {
    return new HttpException('Request error', error.statusCode);
  }
  return new InternalServerErrorException();
}

// Erreurs du lecteur de requêtes d'Express, par exemple un corps trop
// volumineux. `expose` les distingue de l'échec d'un appel à un autre service.
function isRequestError(error: unknown): error is { statusCode: number } {
  return (
    error instanceof Error &&
    'expose' in error &&
    error.expose === true &&
    'statusCode' in error &&
    typeof error.statusCode === 'number'
  );
}

function toBody(exception: HttpException): ApiErrorBody {
  const statusCode = exception.getStatus();
  const { errorCode = '' } = exception;
  const isOwnError = OWN_ERROR_CODE.test(errorCode);
  return {
    statusCode,
    code: isOwnError ? errorCode : (HttpStatus[statusCode] ?? 'UNKNOWN_ERROR'),
    message:
      isOwnError && statusCode < 500
        ? exception.message
        : getDefaultMessage(statusCode),
    ...(exception instanceof ValidationException && {
      fields: exception.fields,
    }),
  };
}
