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
import { BlockModule } from './block/block.module';
import { HealthController } from './health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([
      { name: 'otp-send', ttl: 60_000, limit: 1 },
      { name: 'otp-verify', ttl: 60_000, limit: 3 },
      { name: 'auth-login', ttl: 60_000, limit: 3 },
      { name: 'admin-create', ttl: 60_000, limit: 5 },
      { name: 'user-create', ttl: 60_000, limit: 5 },
      { name: 'health', ttl: 60_00, limit: 1 },
    ]),
    PrismaModule,
    AuthModule,
    AdminModule,
    UserModule,
    MasterTokenConfigModule,
    MasterPlanModule,
    SubscriptionModule,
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
