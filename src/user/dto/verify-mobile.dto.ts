import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class VerifyMobileDto {
  @ApiProperty({ example: '+919876543210', description: 'Mobile number to mark as verified' })
  @IsString()
  @IsNotEmpty({ message: 'mobile is required' })
  @Matches(/^\+?[0-9]{7,15}$/, {
    message: 'mobile must be a valid phone number (7-15 digits, optional leading +)',
  })
  mobile!: string;
}
