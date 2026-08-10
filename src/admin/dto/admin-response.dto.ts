import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class AdminResponseDto {
  @Expose() @ApiProperty() admin_id: string;
  @Expose() @ApiProperty() admin_id_with_prefix: string;
  @Expose() @ApiProperty() full_name: string;
  @Expose() @ApiProperty() mobile_number: string;
  @Expose() @ApiProperty() email: string;
  @Expose() @ApiProperty({ required: false }) profile_picture?: string;
  @Expose() @ApiProperty() role: string;
  @Expose() @ApiProperty() is_mobile_verified: boolean;
  @Expose() @ApiProperty() is_verified: boolean;
  @Expose() @ApiProperty() is_active: boolean;
  @Expose() @ApiProperty({ required: false }) last_login?: Date;
  @Expose() @ApiProperty() created_at: Date;
  @Expose() @ApiProperty({ required: false }) updated_at?: Date;
}
