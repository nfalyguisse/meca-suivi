import { parseCookie } from 'cookie';
import type { CookieOptions, Request, Response } from 'express';

const COOKIE_NAME = 'refresh_token';

/** Durée d'une session sans activité, partagée avec les jetons en base. */
export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// HttpOnly : illisible par le JavaScript de la page. SameSite strict : jamais
// envoyé par un autre site. Le chemin le limite aux routes de connexion.
function cookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'strict',
    // En local, l'API est en HTTP : un cookie Secure pourrait être ignoré
    secure: process.env.NODE_ENV === 'production',
    path: '/auth',
  };
}

export function readRefreshCookie(request: Request): string {
  return parseCookie(request.headers.cookie ?? '')[COOKIE_NAME] ?? '';
}

export function setRefreshCookie(response: Response, token: string): void {
  response.cookie(COOKIE_NAME, token, {
    ...cookieOptions(),
    maxAge: REFRESH_TOKEN_TTL_MS,
  });
}

export function clearRefreshCookie(response: Response): void {
  response.clearCookie(COOKIE_NAME, cookieOptions());
}
