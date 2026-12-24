import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    // Traces distribuées, journaux corrélés, métriques des requêtes et des tâches,
    // suivi des erreurs, alertes, etc. S'inscrire sur https://observe.nestjs.com,
    // puis lancer `npx @nestjs/observe link` pour écrire les clés dans .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'meca-suivi-api',
    }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
