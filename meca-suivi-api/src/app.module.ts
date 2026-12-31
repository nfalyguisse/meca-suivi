import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { ApiErrorFilter } from './common/errors/api-error.filter.js';
import { ValidationException } from './common/validation/validation.exception.js';
import { CustomersModule } from './customers/customers.module.js';
import { GaragesModule } from './garages/garages.module.js';
import { InterventionsModule } from './interventions/interventions.module.js';
import { MaintenanceRulesModule } from './maintenance-rules/maintenance-rules.module.js';
import { MaintenanceTypesModule } from './maintenance-types/maintenance-types.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { UsersModule } from './users/users.module.js';
import { VehiclesModule } from './vehicles/vehicles.module.js';
import { WatchPointsModule } from './watch-points/watch-points.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    GaragesModule,
    UsersModule,
    VehiclesModule,
    CustomersModule,
    MaintenanceTypesModule,
    MaintenanceRulesModule,
    InterventionsModule,
    WatchPointsModule,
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
  providers: [
    AppService,
    { provide: APP_FILTER, useClass: ApiErrorFilter },
    {
      provide: APP_PIPE,
      useValue: new StandardSchemaValidationPipe({
        exceptionFactory: (issues) => new ValidationException(issues),
      }),
    },
  ],
})
export class AppModule {}
