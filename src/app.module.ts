import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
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
})
export class AppModule {}
