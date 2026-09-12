import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class VerifyOtpDto {
  @ApiProperty({
    example: '+919876543210',
    description: 'Mobile number associated with the OTP.',
  })
  @IsString()
  @IsNotEmpty({ message: 'mobile is required' })
  @Matches(/^\+91[6-9]\d{9}$/, {
    message: 'mobile must be a valid Indian mobile number in +91XXXXXXXXXX format',
  })
  mobile!: string;

  @ApiProperty({
    example: '123456',
    description: 'Six-digit numeric OTP.',
  })
  @IsString()
  @IsNotEmpty({ message: 'otp is required' })
  @Matches(/^\d{6}$/, {
    message: 'otp must contain exactly 6 numeric digits',
  })
  otp!: string;
}
