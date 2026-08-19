import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class AdminLoginDto {
  @ApiProperty({ example: 'admin@example.com or +919876543210', description: 'Email or mobile number' })
  @IsString()
  @IsNotEmpty({ message: 'identifier is required' })
  identifier!: string;

  @ApiProperty({ example: 'StrongP@ss123' })
  @IsString()
  @IsNotEmpty({ message: 'password is required' })
  password!: string;

  @ApiPropertyOptional({ example: 'Chrome on Windows', description: 'Stored as last_login_device' })
  @IsOptional()
  @IsString()
  device_id?: string;
}
