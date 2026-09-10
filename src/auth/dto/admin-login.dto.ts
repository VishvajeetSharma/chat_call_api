import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class AdminLoginDto {
  @ApiProperty({ example: 'admin@example.com or +919876543210', description: 'Email or mobile number' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'identifier is required' })
  @MinLength(3, { message: 'identifier must be at least 3 characters long' })
  @MaxLength(255, { message: 'identifier must not exceed 255 characters' })
  @Matches(
    /^(?:[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}|(?:\+91[6-9]\d{9})|(?:[a-zA-Z0-9][a-zA-Z0-9_.@-]{2,50}))$/,
    { message: 'identifier must be a valid email, or Indian mobile number in +91XXXXXXXXXX format' },
  )
  identifier!: string;

  @ApiProperty({ example: 'StrongP@ss123' }) 
  @IsString()
  @IsNotEmpty({ message: 'password is required' })
  @MinLength(6, { message: 'password must be at least 6 characters long' })
  @MaxLength(128, { message: 'password must not exceed 128 characters' })
  @Matches(/^\S+$/, { message: 'password must not contain whitespace' })
  password!: string;

  @ApiPropertyOptional({ example: 'Chrome on Windows', description: 'Stored as last_login_device' })
  @IsOptional()
  @IsString()
  @MaxLength(128, { message: 'device_id must not exceed 128 characters' })
  device_id?: string;
}
