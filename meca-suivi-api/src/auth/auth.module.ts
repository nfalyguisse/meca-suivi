import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthController } from './auth.controller.js';
import { AuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';
import { BearerAuthProvider } from './bearer-auth.provider.js';
import { LOGIN_THROTTLING } from './login-throttling.js';
import { REFRESH_TOKEN_TTL_MS } from './refresh-cookie.js';
import { RefreshTokensRepository } from './refresh-tokens.repository.js';

/**
 * Ferme toutes les routes de l'API. Pour en ouvrir une : `@Public()`,
 * `@Can.Anyone()` (toute personne connectée) ou `@Can(...)` (selon ses droits).
 */
@Module({
  imports: [
    PrismaModule,
    // L'ordre compte : identifier l'utilisateur, puis vérifier ses droits
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        accessToken: {
          key: config.getOrThrow<string>('JWT_SECRET'),
          ttl: '15m',
        },
        refreshToken: { ttl: REFRESH_TOKEN_TTL_MS, absoluteTtl: '30d' },
      }),
    }),
    AuthorizationModule.forRoot(),
    ThrottlerModule.forRoot(LOGIN_THROTTLING),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthRepository,
    BearerAuthProvider,
    RefreshTokensRepository,
  ],
})
export class AuthModule {}
