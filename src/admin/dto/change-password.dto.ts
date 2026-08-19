import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @ApiProperty({ description: 'Current password' })
  @IsString()
  @IsNotEmpty({ message: 'old_password is required' })
  old_password!: string;

  @ApiProperty({ description: 'New password (min 8 characters)' })
  @IsString()
  @IsNotEmpty({ message: 'new_password is required' })
  @MinLength(8, { message: 'new_password must be at least 8 characters long' })
  @MaxLength(100)
  new_password!: string;
}
