import { PasswordHasher } from '@nestjs/authentication';
import { Module } from '@nestjs/common';
import { GaragesModule } from '../garages/garages.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { UsersController } from './users.controller.js';
import { UsersRepository } from './users.repository.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [PrismaModule, GaragesModule],
  controllers: [UsersController],
  providers: [
    UsersService,
    UsersRepository,
    { provide: PasswordHasher, useFactory: () => new PasswordHasher() },
  ],
})
export class UsersModule {}
