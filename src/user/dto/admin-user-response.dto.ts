import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { UserResponseDto } from './user-response.dto';

// Adds moderation-only fields on top of the public UserResponseDto shape, for admin endpoints.
export class AdminUserResponseDto extends UserResponseDto {
  @Expose() @ApiProperty({ required: false }) deleted_at?: Date;
  @Expose() @ApiProperty({ required: false }) blocked_at?: Date;
  @Expose() @ApiProperty({ required: false, enum: ['admin', 'self'] }) deleted_by?: string;
  @Expose() @ApiProperty({ required: false, description: 'user_login.failed_login_attempts' }) failed_login_attempts?: number;
  @Expose() @ApiProperty({ required: false, description: 'user_login.status: active | inactive | locked' }) login_status?: string;
  @Expose() @ApiProperty({ required: false, enum: ['otp', 'password'] }) login_with?: string;
  @Expose() @ApiProperty({ required: false }) login_device_ip?: string;
  @Expose() @ApiProperty({ required: false, enum: ['web', 'mobile'] }) login_with_device?: string;
}
