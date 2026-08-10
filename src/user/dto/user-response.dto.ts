import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class UserResponseDto {
  @Expose() @ApiProperty() user_id: string;
  @Expose() @ApiProperty() user_id_with_prefix: string;
  @Expose() @ApiProperty() user_name: string;
  @Expose() @ApiProperty() full_name: string;
  @Expose() @ApiProperty() mobile_number: string;
  @Expose() @ApiProperty({ required: false }) profile_picture?: string;
  @Expose() @ApiProperty({ required: false }) bio?: string;
  @Expose() @ApiProperty() gender: string;
  @Expose() @ApiProperty() is_mobile_verified: boolean;
  @Expose() @ApiProperty() is_verified: boolean;
  @Expose() @ApiProperty() is_active: boolean;
  @Expose() @ApiProperty({ required: false }) last_login?: Date;
  @Expose() @ApiProperty() last_seen: Date;
  @Expose() @ApiProperty() is_blocked: boolean;
  @Expose() @ApiProperty({ required: false }) block_reason?: string;
  @Expose() @ApiProperty() created_at: Date;
  @Expose() @ApiProperty({ required: false }) updated_at?: Date;
}
