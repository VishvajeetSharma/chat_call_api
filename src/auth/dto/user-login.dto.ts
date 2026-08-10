import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class UserLoginDto {
  @ApiProperty({ example: 'john_doe', description: 'user_name or mobile_number' })
  @IsString()
  @IsNotEmpty({ message: 'identifier is required' })
  identifier: string;

  @ApiProperty({ example: 'StrongP@ss123' })
  @IsString()
  @IsNotEmpty({ message: 'password is required' })
  password: string;

  @ApiPropertyOptional({ example: 'device-uuid-1234', description: 'Optional device identifier' })
  @IsOptional()
  @IsString()
  device_id?: string;
}
