import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose, Transform } from 'class-transformer';

@Exclude()
export class UserResponseDto {
  @Expose()
  @Transform(({ value }) => value?.toString())
  @ApiProperty({ type: String })
  id!: string;

  @Expose() @ApiProperty() id_with_prefix!: string;
  @Expose() @ApiProperty() username!: string;
  @Expose() @ApiProperty() full_name!: string;
  @Expose() @ApiProperty({ required: false }) profile_picture?: string;
  @Expose() @ApiProperty({ required: false }) bio?: string;
  @Expose() @ApiProperty() gender!: string;
  @Expose() @ApiProperty({ description: 'pending_verification | verified | blocked | deleted' }) status!: string;

  // Flattened in from user_login by the service — not present on the raw User row.
  @Expose() @ApiProperty({ required: false }) mobile?: string;
  @Expose() @ApiProperty({ required: false }) is_mobile_verified?: boolean;

  // Flattened in from user_activity by the service.
  @Expose() @ApiProperty({ required: false }) is_online?: boolean;
  @Expose() @ApiProperty({ required: false }) last_seen_at?: Date;
  @Expose() @ApiProperty({ required: false }) last_login_at?: Date;

  @Expose() @ApiProperty() created_at!: Date;
  @Expose() @ApiProperty({ required: false }) updated_at?: Date;
}
