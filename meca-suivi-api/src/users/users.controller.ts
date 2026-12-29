import { Can } from '@nestjs/authorization';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { GaragePolicy, targetGarage } from '../garages/garage.policy.js';
import { garageIdSchema } from '../garages/garages.schemas.js';
import type { UserDetails } from './users.repository.js';
import {
  createUserSchema,
  updateUserSchema,
  userIdSchema,
  type CreateUser,
  type UpdateUser,
} from './users.schemas.js';
import { UsersService } from './users.service.js';

// Réservé au gérant, pour l'équipe de son garage
@Controller('garages/:garageId/users')
@Can(GaragePolicy, 'manage', targetGarage)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Post()
  create(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Body({ schema: createUserSchema }) body: CreateUser,
  ): Promise<UserDetails> {
    return this.users.create(garageId, body);
  }

  @Get()
  findAll(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
  ): Promise<UserDetails[]> {
    return this.users.findAll(garageId);
  }

  @Get(':id')
  findOne(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('id', { schema: userIdSchema }) id: string,
  ): Promise<UserDetails> {
    return this.users.findOne(garageId, id);
  }

  @Patch(':id')
  update(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('id', { schema: userIdSchema }) id: string,
    @Body({ schema: updateUserSchema }) body: UpdateUser,
  ): Promise<UserDetails> {
    return this.users.update(garageId, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @Param('garageId', { schema: garageIdSchema }) garageId: string,
    @Param('id', { schema: userIdSchema }) id: string,
  ): Promise<void> {
    return this.users.remove(garageId, id);
  }
}
