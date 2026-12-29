import { minutes, type ThrottlerModuleOptions } from '@nestjs/throttler';

/**
 * Limite les tentatives d'inscription et de connexion : par adresse IP, et par
 * compte visé pour freiner une attaque répartie sur plusieurs adresses.
 */
export const LOGIN_THROTTLING: ThrottlerModuleOptions = {
  throttlers: [
    // Assez large pour toute l'équipe d'un garage, qui partage une même IP
    { name: 'ip', ttl: minutes(1), limit: 20 },
    {
      name: 'account',
      ttl: minutes(15),
      limit: 10,
      getTracker: (request) => {
        const email = (request.body as { email?: unknown } | undefined)?.email;
        return typeof email === 'string'
          ? `account:${email.trim().toLowerCase()}`
          : `ip:${request.ip}`;
      },
    },
  ],
};
