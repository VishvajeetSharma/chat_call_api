import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class VerifyMobileDto {
  @ApiProperty({ example: '+919876543210', description: 'Mobile number to mark as verified' })
  @IsString()
  @IsNotEmpty({ message: 'mobile_number is required' })
  @Matches(/^\+?[0-9]{7,15}$/, {
    message: 'mobile_number must be a valid phone number (7-15 digits, optional leading +)',
  })
  mobile_number: string;
}
