import {
  AuthenticationError,
  PasswordHasher,
  TokenService,
  type TokenPair,
} from '@nestjs/authentication';
import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { GARAGE_DUPLICATES } from '../garages/garages.service.js';
import { rejectDuplicate } from '../prisma/prisma-error.js';
import { USER_DUPLICATES } from '../users/users.service.js';
import { AuthRepository } from './auth.repository.js';
import type { Login, Signup } from './auth.schemas.js';
import type { AuthenticatedUser } from './authenticated-user.js';

export interface OpenedSession {
  tokens: TokenPair;
  user: AuthenticatedUser;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly accounts: AuthRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  async signup(data: Signup): Promise<OpenedSession> {
    const passwordHash = await this.passwordHasher.hash(data.user.password);
    const user = await rejectDuplicate(
      this.accounts.createGarageWithAdmin(data, passwordHash),
      { ...GARAGE_DUPLICATES, ...USER_DUPLICATES },
    );
    return this.openSession(user);
  }

  async login({ email, password }: Login): Promise<OpenedSession> {
    const found = await this.accounts.findCredentials(email);
    // Vérifié même si l'email est inconnu : sinon, une réponse plus rapide
    // révélerait quels emails ont un compte
    const valid = await this.passwordHasher.verify(
      password,
      found?.passwordHash,
    );
    if (!found || !valid) {
      throw new UnauthorizedException('Email ou mot de passe incorrect.', {
        errorCode: 'INVALID_CREDENTIALS',
      });
    }
    if (!found.active) {
      throw new ForbiddenException(
        'Ce compte est désactivé. Contactez le gérant du garage.',
        { errorCode: 'ACCOUNT_DISABLED' },
      );
    }
    return this.openSession(found.user);
  }

  /** Échange le refresh token contre une nouvelle paire : il ne sert qu'une fois. */
  async refresh(refreshToken: string): Promise<TokenPair> {
    try {
      return await this.tokens.refresh(refreshToken);
    } catch (error) {
      if (error instanceof AuthenticationError) {
        throw new UnauthorizedException(
          'Votre session a expiré. Veuillez vous reconnecter.',
          { errorCode: 'SESSION_EXPIRED', cause: error },
        );
      }
      throw error;
    }
  }

  async logout(refreshToken: string): Promise<void> {
    await this.tokens.revoke(refreshToken);
  }

  private async openSession(user: AuthenticatedUser): Promise<OpenedSession> {
    const tokens = await this.tokens.issue(user.id, { method: 'password' });
    return { tokens, user };
  }
}
