import { BadRequestException, HttpException, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { OtpService } from './otp.service';
import { SmsService } from '../sms/sms.service';

describe('OtpService', () => {
  let service: OtpService;
  let sms: { sendOtp: jest.Mock };

  beforeEach(async () => {
    sms = {
      sendOtp: jest.fn().mockResolvedValue(undefined),
    };

    const module = await Test.createTestingModule({
      providers: [
        OtpService,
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
    sms.sendOtp.mockResolvedValue(undefined);
    const result = await service.sendOtp('+919876543210');

    expect(result).toEqual({ success: true, message: 'OTP sent successfully' });
    expect(sms.sendOtp).toHaveBeenCalledTimes(1);
  });

  it('rejects resend before cooldown finishes', async () => {
    sms.sendOtp.mockResolvedValue(undefined);
    await service.sendOtp('+919876543210');

    await expect(service.sendOtp('+919876543210')).rejects.toBeInstanceOf(HttpException);
  });

  it('returns a generic internal error when provider sending fails', async () => {
    sms.sendOtp.mockRejectedValue(new Error('provider failed'));

    await expect(service.sendOtp('+919876543210')).rejects.toBeInstanceOf(InternalServerErrorException);
  });

  it('handles correct OTP verification success without leaking the code', async () => {
    sms.sendOtp.mockResolvedValue(undefined);
    await service.sendOtp('+919876543210');

    const otp = '123456';
    const sentOtp = await service['otpStore'].get('+919876543210')?.otp;

    await expect(service.verifyOtp('+919876543210', sentOtp ?? otp)).resolves.toEqual({
      success: true,
      message: 'OTP verified successfully',
    });
  });

  it('surfaces an expired OTP message after deletion', async () => {
    sms.sendOtp.mockResolvedValue(undefined);
    await service.sendOtp('+919876543210');

    const record = service['otpStore'].get('+919876543210');
    if (record) {
      record.expiresAt = new Date(Date.now() - 60_000);
      service['otpStore'].set('+919876543210', record);
    }

    await expect(service.verifyOtp('+919876543210', '123456')).resolves.toEqual({
      success: false,
      message: 'OTP has expired',
    });
  });
});
