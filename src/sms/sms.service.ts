import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  constructor(private readonly config: ConfigService) {}

  async sendOtp(mobile: string, otp: string): Promise<void> {
    const apiKey = this.config.get<string>('FAST2SMS_API_KEY');
    if (!apiKey) {
      throw new InternalServerErrorException('SMS provider is not configured');
    }

    const normalizedNumbers = mobile.replace(/^\+91/, '');
    const message = `Your Connecto OTP is ${otp}. It is valid for 5 minutes. Do not share this code with anyone.`;

    const payload = {
      message,
      route: 'q',
      numbers: normalizedNumbers,
      sms_details: '0',
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          Authorization: apiKey,
          'Content-Type': 'application/json',
          'cache-control': 'no-cache',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const raw = await response.text();
      const data = raw ? JSON.parse(raw) : null;

      if (!response.ok || data?.return !== true) {
        this.logger.error(`Fast2SMS send OTP failed for ${mobile}: ${raw}`);
        throw new InternalServerErrorException('Unable to send OTP right now');
      }

      return;
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        this.logger.warn(`Fast2SMS send OTP timeout for ${mobile}`);
      } else {
        this.logger.error(`Fast2SMS send OTP failed for ${mobile}`, error instanceof Error ? error.stack : undefined);
      }
      throw new InternalServerErrorException('Unable to send OTP right now');
    } finally {
      clearTimeout(timeout);
    }
  }
}
