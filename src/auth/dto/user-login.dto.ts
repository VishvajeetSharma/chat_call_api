import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class UserLoginDto {
  @ApiProperty({ example: 'john_doe', description: 'username or mobile' })
  @IsString()
  @IsNotEmpty({ message: 'identifier is required' })
  identifier!: string;

  @ApiProperty({ example: 'StrongP@ss123' })
  @IsString()
  @IsNotEmpty({ message: 'password is required' })
  password!: string;
}
