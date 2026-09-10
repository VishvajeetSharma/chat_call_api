import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class VerifyMobileDto {
  @ApiProperty({ example: '+919876543210', description: 'Mobile number to mark as verified in +91XXXXXXXXXX format' })
  @IsString()
  @IsNotEmpty({ message: 'mobile is required' })
  @Matches(/^\+91[6-9]\d{9}$/, {
    message: 'mobile must be a valid Indian mobile number in +91XXXXXXXXXX format',
  })
  mobile!: string;
}
