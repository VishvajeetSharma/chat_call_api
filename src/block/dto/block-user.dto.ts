import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class BlockUserDto {
  @ApiProperty({ description: 'user_id of the user to block' })
  @IsUUID(undefined, { message: 'blocked_user_id must be a valid UUID' })
  @IsNotEmpty({ message: 'blocked_user_id is required' })
  blocked_user_id: string;

  @ApiPropertyOptional({ example: 'Sending unwanted messages' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}
