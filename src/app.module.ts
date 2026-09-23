import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { AdminModule } from './admin/admin.module';
import { UserModule } from './user/user.module';
import { MasterTokenConfigModule } from './master-token-config/master-token-config.module';
import { MasterPlanModule } from './master-plan/master-plan.module';
import { SubscriptionModule } from './subscription/subscription.module';
import { PaymentModule } from './payment/payment.module';
import { TokenModule } from './token/token.module';
import { BlockModule } from './block/block.module';
import { HealthController } from './health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([
      { name: 'default', ttl: 60_000, limit: 60 },  // baseline: 60 req/min
      { name: 'strict', ttl: 60_000, limit: 10 },   // writes/mutations: 10 req/min
      { name: 'auth', ttl: 60_000, limit: 5 },      // auth-sensitive: 5 req/min
    ]),
    PrismaModule,
    AuthModule,
    AdminModule,
    UserModule,
    MasterTokenConfigModule,
    MasterPlanModule,
    SubscriptionModule,
    PaymentModule,
    TokenModule,
    BlockModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
