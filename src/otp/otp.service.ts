import {
  BadRequestException,
  HttpException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { randomInt } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { SmsService } from '../sms/sms.service';

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);
  private readonly otpExpiryMinutes: number;
  private readonly resendCooldownSeconds: number;
  private readonly maxAttempts: number;
  private readonly sendRateLimitWindowSeconds: number;
  private readonly sendRateLimitMaxRequests: number;
  private readonly verifyRateLimitWindowSeconds: number;
  private readonly verifyRateLimitMaxRequests: number;
  private readonly sendRateMap = new Map<string, { count: number; startedAt: Date }>();
  private readonly verifyRateMap = new Map<string, { count: number; startedAt: Date }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly smsService: SmsService,
  ) {
    this.otpExpiryMinutes = Number(this.config.get<string>('OTP_EXPIRY_MINUTES') ?? '5');
    this.resendCooldownSeconds = Number(this.config.get<string>('OTP_RESEND_COOLDOWN_SECONDS') ?? '60');
    this.maxAttempts = Number(this.config.get<string>('OTP_MAX_ATTEMPTS') ?? '5');
    this.sendRateLimitWindowSeconds = Number(this.config.get<string>('OTP_SEND_RATE_LIMIT_WINDOW_SECONDS') ?? '60');
    this.sendRateLimitMaxRequests = Number(this.config.get<string>('OTP_SEND_RATE_LIMIT_MAX_REQUESTS') ?? '3');
    this.verifyRateLimitWindowSeconds = Number(this.config.get<string>('OTP_VERIFY_RATE_LIMIT_WINDOW_SECONDS') ?? '60');
    this.verifyRateLimitMaxRequests = Number(this.config.get<string>('OTP_VERIFY_RATE_LIMIT_MAX_REQUESTS') ?? '5');
  }

  normalizeMobile(mobile: string): string {
    const digits = mobile.trim().replace(/\s+/g, '').replace(/[-+()]/g, '');
    if (/^91\d{10}$/.test(digits)) {
      return `+${digits}`;
    }
    if (/^\d{10}$/.test(digits)) {
      return `+91${digits}`;
    }
    if (/^\+91\d{10}$/.test(mobile.trim())) {
      return mobile.trim();
    }
    return mobile.trim();
  }

  isValidIndianMobile(mobile: string): boolean {
    const normalized = this.normalizeMobile(mobile);
    return /^\+91[6-9]\d{9}$/.test(normalized);
  }

  async sendOtp(mobile: string): Promise<{ success: boolean; message: string }> {
    const normalizedMobile = this.normalizeMobile(mobile);
    if (!this.isValidIndianMobile(normalizedMobile)) {
      throw new BadRequestException({ success: false, message: 'Invalid mobile number' });
    }

    await this.enforceRateLimit(this.sendRateMap, normalizedMobile, this.sendRateLimitWindowSeconds, this.sendRateLimitMaxRequests, 'send-otp');

    const existing = await this.prisma.otpVerification.findUnique({ where: { mobile: normalizedMobile } });
    if (existing) {
      const secondsSinceCreate = Math.floor((Date.now() - existing.created_at.getTime()) / 1000);
      if (secondsSinceCreate < this.resendCooldownSeconds) {
        throw new HttpException({ success: false, message: 'Please wait before requesting another OTP' }, 429);
      }
      await this.prisma.otpVerification.delete({ where: { mobile: normalizedMobile } });
    }

    const otp = this.generateOtp();
    const otpHash = await bcrypt.hash(otp, 10);
    const expiresAt = new Date(Date.now() + this.otpExpiryMinutes * 60 * 1000);

    try {
      await this.prisma.otpVerification.create({
        data: {
          mobile: normalizedMobile,
          otp_hash: otpHash,
          expires_at: expiresAt,
          attempts: 0,
          verified: false,
        },
      });

      await this.smsService.sendOtp(normalizedMobile, otp);
      return { success: true, message: 'OTP sent successfully' };
    } catch (error) {
      await this.prisma.otpVerification.delete({ where: { mobile: normalizedMobile } }).catch(() => undefined);
      if (error instanceof HttpException && error.getStatus() === 429) {
        throw error;
      }
      this.logger.error(`Failed while sending OTP for ${normalizedMobile}`, error instanceof Error ? error.stack : undefined);
      throw new InternalServerErrorException('Unable to send OTP right now');
    }
  }

  async verifyOtp(mobile: string, otp: string): Promise<{ success: boolean; message: string }> {
    const normalizedMobile = this.normalizeMobile(mobile);
    if (!this.isValidIndianMobile(normalizedMobile)) {
      throw new BadRequestException({ success: false, message: 'Invalid mobile number' });
    }
    if (!/^\d{6}$/.test(otp.trim())) {
      throw new BadRequestException({ success: false, message: 'Invalid OTP format' });
    }

    await this.enforceRateLimit(this.verifyRateMap, normalizedMobile, this.verifyRateLimitWindowSeconds, this.verifyRateLimitMaxRequests, 'verify-otp');

    const record = await this.prisma.otpVerification.findUnique({ where: { mobile: normalizedMobile } });
    if (!record) {
      return { success: false, message: 'Invalid OTP' };
    }

    if (record.expires_at.getTime() < Date.now()) {
      await this.prisma.otpVerification.delete({ where: { mobile: normalizedMobile } });
      return { success: false, message: 'OTP has expired' };
    }

    if (record.attempts >= this.maxAttempts) {
      await this.prisma.otpVerification.delete({ where: { mobile: normalizedMobile } });
      return { success: false, message: 'Maximum attempts exceeded' };
    }

    const matches = await bcrypt.compare(otp.trim(), record.otp_hash);
    if (!matches) {
      const nextAttempts = record.attempts + 1;
      await this.prisma.otpVerification.update({
        where: { mobile: normalizedMobile },
        data: { attempts: nextAttempts },
      });

      if (nextAttempts >= this.maxAttempts) {
        await this.prisma.otpVerification.delete({ where: { mobile: normalizedMobile } });
        return { success: false, message: 'Maximum attempts exceeded' };
      }

      return { success: false, message: 'Invalid OTP' };
    }

    await this.prisma.otpVerification.delete({ where: { mobile: normalizedMobile } });
    return { success: true, message: 'OTP verified successfully' };
  }

  private generateOtp(): string {
    return String(randomInt(100000, 999999));
  }

  private async enforceRateLimit(
    bucketMap: Map<string, { count: number; startedAt: Date }>,
    key: string,
    windowSeconds: number,
    maxRequests: number,
    route: string,
  ): Promise<void> {
    const now = new Date();
    const existing = bucketMap.get(key);
    if (!existing || now.getTime() - existing.startedAt.getTime() >= windowSeconds * 1000) {
      bucketMap.set(key, { count: 1, startedAt: now });
      return;
    }

    existing.count += 1;
    if (existing.count > maxRequests) {
      this.logger.warn(`Rate limit exceeded for ${route} mobile ${key}`);
      throw new HttpException({ success: false, message: 'Too many OTP requests. Please try again later' }, 429);
    }
  }
}
