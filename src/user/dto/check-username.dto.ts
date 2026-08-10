import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class CheckUsernameDto {
  @ApiProperty({ example: 'john_doe', description: 'user_name to check for existence' })
  @IsString()
  @IsNotEmpty({ message: 'user_name is required' })
  user_name: string;
}
