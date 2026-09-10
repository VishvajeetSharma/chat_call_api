import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateAdminDto {
  @ApiProperty({ example: 'John Doe', description: 'Full name of the admin' })
  @IsString()
  @IsNotEmpty({ message: 'full_name is required' })
  @MaxLength(100)
  full_name!: string;

  @ApiProperty({ example: 'admin@example.com', description: 'Unique email address' })
  @IsEmail({}, { message: 'email must be a valid email address' })
  @IsNotEmpty({ message: 'email is required' })
  email!: string;

  @ApiPropertyOptional({ example: '+919876543210', description: 'Unique mobile number in +91XXXXXXXXXX format (optional)' })
  @IsOptional()
  @IsString()
  @Matches(/^\+91[6-9]\d{9}$/, {
    message: 'mobile must be a valid Indian mobile number in +91XXXXXXXXXX format',
  })
  mobile?: string;

  @ApiProperty({ example: 'StrongP@ss123', description: 'Password (min 8 characters)' })
  @IsString()
  @IsNotEmpty({ message: 'password is required' })
  @MinLength(8, { message: 'password must be at least 8 characters long' })
  @MaxLength(100)
  password!: string;
}
