import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { LoginDevice } from '../../common/enums';

export class UserLoginDto {
  @ApiProperty({ example: 'john_doe', description: 'username or mobile' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'identifier is required' })
  @MinLength(3, { message: 'identifier must be at least 3 characters long' })
  @MaxLength(50, { message: 'identifier must not exceed 50 characters' })
  @Matches(/^(?:\+91[6-9]\d{9}|[a-zA-Z0-9][a-zA-Z0-9_.@-]{2,50})$/, {
    message: 'identifier must be a valid Indian mobile number in +91XXXXXXXXXX format or username',
  })
  identifier!: string;

  @ApiProperty({ example: 'StrongP@ss123' })
  @IsString()
  @IsNotEmpty({ message: 'password is required' })
  @MinLength(6, { message: 'password must be at least 6 characters long' })
  @MaxLength(128, { message: 'password must not exceed 128 characters' })
  @Matches(/^\S+$/, { message: 'password must not contain whitespace' })
  password!: string;

  @ApiProperty({ required: false, example: '192.168.1.1' })
  @IsOptional()
  @IsString()
  @MaxLength(45)
  login_device_ip?: string;

  @ApiProperty({ required: false, enum: LoginDevice })
  @IsOptional()
  @IsEnum(LoginDevice)
  login_with_device?: LoginDevice;
}
