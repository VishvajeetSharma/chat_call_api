import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { UserResponseDto } from './user-response.dto';

// Adds moderation-only fields on top of the public UserResponseDto shape, for admin endpoints.
export class AdminUserResponseDto extends UserResponseDto {
  @Expose() @ApiProperty() is_deleted: boolean;
  @Expose() @ApiProperty({ required: false }) deleted_at?: Date;
  @Expose() @ApiProperty({ required: false }) restored_at?: Date;
  @Expose() @ApiProperty({ required: false }) blocked_at?: Date;
}
