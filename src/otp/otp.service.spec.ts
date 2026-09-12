import { BadRequestException, HttpException, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { OtpService } from './otp.service';
import { PrismaService } from '../prisma/prisma.service';
import { SmsService } from '../sms/sms.service';

describe('OtpService', () => {
  let service: OtpService;
  let prisma: { otpVerification: { findUnique: jest.Mock; delete: jest.Mock; create: jest.Mock; update: jest.Mock } };
  let sms: { sendOtp: jest.Mock };

  beforeEach(async () => {
    prisma = {
      otpVerification: {
        findUnique: jest.fn(),
        delete: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };
    sms = {
      sendOtp: jest.fn().mockResolvedValue(undefined),
    };

    const module = await Test.createTestingModule({
      providers: [
        OtpService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
        {
          provide: SmsService,
          useValue: sms,
        },
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) => ({
              OTP_EXPIRY_MINUTES: '5',
              OTP_RESEND_COOLDOWN_SECONDS: '60',
              OTP_MAX_ATTEMPTS: '5',
              OTP_SEND_RATE_LIMIT_WINDOW_SECONDS: '60',
              OTP_SEND_RATE_LIMIT_MAX_REQUESTS: '3',
              OTP_VERIFY_RATE_LIMIT_WINDOW_SECONDS: '60',
              OTP_VERIFY_RATE_LIMIT_MAX_REQUESTS: '5',
            }[key] ?? '1'),
          },
        },
      ],
    }).compile();

    service = module.get(OtpService);
  });

  it('validates a malformed mobile number before sending OTP', async () => {
    await expect(service.sendOtp('12345')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('generates and sends OTP successfully with a clean message', async () => {
    prisma.otpVerification.findUnique.mockResolvedValue(null);
    prisma.otpVerification.create.mockResolvedValue({});
    sms.sendOtp.mockResolvedValue(undefined);

    const result = await service.sendOtp('+919876543210');

    expect(result).toEqual({ success: true, message: 'OTP sent successfully' });
    expect(sms.sendOtp).toHaveBeenCalledTimes(1);
  });

  it('rejects resend before cooldown finishes', async () => {
    prisma.otpVerification.findUnique.mockResolvedValue({
      mobile: '+919876543210',
      created_at: new Date(Date.now() - 5_000),
    });

    await expect(service.sendOtp('+919876543210')).rejects.toBeInstanceOf(HttpException);
  });

  it('returns a generic internal error when provider sending fails', async () => {
    prisma.otpVerification.findUnique.mockResolvedValue(null);
    prisma.otpVerification.create.mockResolvedValue({});
    sms.sendOtp.mockRejectedValue(new Error('provider failed'));
    prisma.otpVerification.delete.mockResolvedValue({});

    await expect(service.sendOtp('+919876543210')).rejects.toBeInstanceOf(InternalServerErrorException);
  });

  it('handles correct OTP verification success without leaking the code', async () => {
    const otp = '123456';
    const hash = await bcrypt.hash(otp, 10);
    prisma.otpVerification.findUnique.mockResolvedValue({
      mobile: '+919876543210',
      otp_hash: hash,
      expires_at: new Date(Date.now() + 60_000),
      attempts: 0,
    });
    prisma.otpVerification.delete.mockResolvedValue({});

    const result = await service.verifyOtp('+919876543210', otp);

    expect(result).toEqual({ success: true, message: 'OTP verified successfully' });
  });

  it('surfaces an expired OTP message after deletion', async () => {
    prisma.otpVerification.findUnique.mockResolvedValue({
      mobile: '+919876543210',
      otp_hash: 'fake',
      expires_at: new Date(Date.now() - 60_000),
      attempts: 0,
    });
    prisma.otpVerification.delete.mockResolvedValue({});

    await expect(service.verifyOtp('+919876543210', '123456')).resolves.toEqual({
      success: false,
      message: 'OTP has expired',
    });
  });
});
