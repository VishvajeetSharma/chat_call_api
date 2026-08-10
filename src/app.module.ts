import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { AdminModule } from './admin/admin.module';
import { UserModule } from './user/user.module';
import { MasterUsageConfigModule } from './master-usage-config/master-usage-config.module';
import { MasterPlanModule } from './master-plan/master-plan.module';
import { SubscriptionModule } from './subscription/subscription.module';
import { BlockModule } from './block/block.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    AdminModule,
    UserModule,
    MasterUsageConfigModule,
    MasterPlanModule,
    SubscriptionModule,
    BlockModule,
  ],
})
export class AppModule {}
