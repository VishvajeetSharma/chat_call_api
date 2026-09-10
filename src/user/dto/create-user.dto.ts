import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { Gender } from '../../common/enums';

export class CreateUserDto {
  @ApiProperty({ example: 'john_doe', description: 'Unique public username' })
  @IsString()
  @IsNotEmpty({ message: 'username is required' })
  @Matches(/^[a-zA-Z0-9_.]{3,30}$/, {
    message: 'username must be 3-30 characters and contain only letters, numbers, dots and underscores',
  })
  username!: string;

  @ApiProperty({ example: 'John Doe', description: 'Full name of the user' })
  @IsString()
  @IsNotEmpty({ message: 'full_name is required' })
  @MaxLength(100)
  full_name!: string;

  @ApiProperty({ example: '+919876543210', description: 'Unique mobile number in +91XXXXXXXXXX format' })
  @IsString()
  @IsNotEmpty({ message: 'mobile is required' })
  @Matches(/^\+91[6-9]\d{9}$/, {
    message: 'mobile must be a valid Indian mobile number in +91XXXXXXXXXX format',
  })
  mobile!: string;

  @ApiProperty({ enum: Gender, example: Gender.MALE, description: 'Gender of the user' })
  @IsEnum(Gender, { message: 'gender must be one of: male, female, other' })
  @IsNotEmpty({ message: 'gender is required' })
  gender!: Gender;

  @ApiProperty({ example: 'StrongP@ss123', description: 'Password (min 8 characters)' })
  @IsString()
  @IsNotEmpty({ message: 'password is required' })
  @MinLength(8, { message: 'password must be at least 8 characters long' })
  @MaxLength(100)
  password!: string;

  @ApiPropertyOptional({ example: 'Coffee, code, and cats.' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  bio?: string;
}
