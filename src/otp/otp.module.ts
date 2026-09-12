import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SmsModule } from '../sms/sms.module';
import { OtpService } from './otp.service';

@Module({
  imports: [ConfigModule, SmsModule],
  providers: [OtpService],
  exports: [OtpService],
})
export class OtpModule {}
