import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsNumberString, IsOptional, IsString, MaxLength } from 'class-validator';

export class BlockUserDto {
  @ApiProperty({ description: 'id of the user to block', example: '42' })
  @IsNumberString({}, { message: 'blocked_user_id must be a valid numeric id' })
  @IsNotEmpty({ message: 'blocked_user_id is required' })
  blocked_user_id!: string;

  @ApiPropertyOptional({ example: 'Sending unwanted messages' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}
