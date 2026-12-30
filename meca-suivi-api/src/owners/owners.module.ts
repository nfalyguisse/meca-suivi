import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { OwnersRepository } from './owners.repository.js';

@Module({
  imports: [PrismaModule],
  providers: [OwnersRepository],
  exports: [OwnersRepository],
})
export class OwnersModule {}
