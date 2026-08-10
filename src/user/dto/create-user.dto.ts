import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { Gender } from '../../common/enums';

export class CreateUserDto {
  @ApiProperty({ example: 'john_doe', description: 'Unique username' })
  @IsString()
  @IsNotEmpty({ message: 'user_name is required' })
  @Matches(/^[a-zA-Z0-9_.]{3,30}$/, {
    message: 'user_name must be 3-30 characters and contain only letters, numbers, dots and underscores',
  })
  user_name: string;

  @ApiProperty({ example: 'John Doe', description: 'Full name of the user' })
  @IsString()
  @IsNotEmpty({ message: 'full_name is required' })
  @MaxLength(150)
  full_name: string;

  @ApiProperty({ example: '+919876543210', description: 'Unique mobile number' })
  @IsString()
  @IsNotEmpty({ message: 'mobile_number is required' })
  @Matches(/^\+?[0-9]{7,15}$/, {
    message: 'mobile_number must be a valid phone number (7-15 digits, optional leading +)',
  })
  mobile_number: string;

  @ApiProperty({ enum: Gender, example: Gender.MALE, description: 'Gender of the user' })
  @IsEnum(Gender, { message: 'gender must be one of: male, female, other' })
  @IsNotEmpty({ message: 'gender is required' })
  gender: Gender;

  @ApiProperty({ example: 'StrongP@ss123', description: 'Password (min 8 characters)' })
  @IsString()
  @IsNotEmpty({ message: 'password is required' })
  @MinLength(8, { message: 'password must be at least 8 characters long' })
  @MaxLength(100)
  password: string;
}
