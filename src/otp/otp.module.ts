import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '../prisma/prisma.module';
import { SmsModule } from '../sms/sms.module';
import { OtpService } from './otp.service';

@Module({
  imports: [ConfigModule, PrismaModule, SmsModule],
  providers: [OtpService],
  exports: [OtpService],
})
export class OtpModule {}
