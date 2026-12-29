import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { GaragesService } from '../garages/garages.service.js';
import { rejectDuplicate } from '../prisma/prisma-error.js';
import {
  UsersRepository,
  type TeamChange,
  type UserDetails,
} from './users.repository.js';
import type { CreateUser, UpdateUser } from './users.schemas.js';

// Ne correspond à aucun mot de passe possible
const DISABLED_PASSWORD = '!';

export const USER_DUPLICATES = {
  users_email_key: {
    errorCode: 'EMAIL_ALREADY_EXISTS',
    message: 'Cet email est déjà utilisé.',
  },
};

@Injectable()
export class UsersService {
  constructor(
    private readonly users: UsersRepository,
    private readonly garages: GaragesService,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async create(garageId: string, data: CreateUser): Promise<UserDetails> {
    await this.garages.findOne(garageId);
    const passwordHash = await this.passwordHasher.hash(data.password);
    return rejectDuplicate(
      this.users.create(garageId, data, passwordHash),
      USER_DUPLICATES,
    );
  }

  async findAll(garageId: string): Promise<UserDetails[]> {
    await this.garages.findOne(garageId);
    return this.users.findAll(garageId);
  }

  async findOne(garageId: string, id: string): Promise<UserDetails> {
    return ensureFound(await this.users.findOne(garageId, id));
  }

  async update(
    garageId: string,
    id: string,
    data: UpdateUser,
  ): Promise<UserDetails> {
    const updated = await rejectDuplicate(
      this.users.update(
        garageId,
        id,
        // Un compte désactivé perd aussi ses sessions ouvertes
        data.active === false
          ? { ...data, refreshTokens: { deleteMany: {} } }
          : data,
        ensureAdminRemains,
      ),
      USER_DUPLICATES,
    );
    return ensureFound(updated);
  }

  /** Anonymise le compte : la ligne reste, car les interventions s'y réfèrent. */
  async remove(garageId: string, id: string): Promise<void> {
    const removed = await this.users.update(
      garageId,
      id,
      {
        firstName: 'Compte',
        lastName: 'supprimé',
        email: `${id}@anonymized.invalid`,
        passwordHash: DISABLED_PASSWORD,
        active: false,
        anonymizedAt: new Date(),
        refreshTokens: { deleteMany: {} },
      },
      ensureAdminRemains,
    );
    ensureFound(removed);
  }
}

function ensureFound(user: UserDetails | null): UserDetails {
  if (!user) {
    throw new NotFoundException('Cet utilisateur est introuvable.', {
      errorCode: 'USER_NOT_FOUND',
    });
  }
  return user;
}

// Sans gérant actif, plus personne ne pourrait gérer l'équipe du garage
function ensureAdminRemains({ before, activeAdminCount }: TeamChange): void {
  const wasActiveAdmin = before.active && before.role === 'GARAGE_ADMIN';
  if (wasActiveAdmin && activeAdminCount === 0) {
    throw new ConflictException(
      'Le garage doit garder au moins un gérant actif.',
      { errorCode: 'LAST_ACTIVE_ADMIN' },
    );
  }
}
