import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class CheckUsernameDto {
  @ApiProperty({ example: 'john_doe', description: 'username to check for existence' })
  @IsString()
  @IsNotEmpty({ message: 'username is required' })
  username!: string;
}
