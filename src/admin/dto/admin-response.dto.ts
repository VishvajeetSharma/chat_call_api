import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose, Transform } from 'class-transformer';

@Exclude()
export class AdminResponseDto {
  @Expose()
  @Transform(({ value }) => value?.toString())
  @ApiProperty({ type: String })
  id!: string;

  @Expose() @ApiProperty() full_name!: string;
  @Expose() @ApiProperty() email!: string;
  @Expose() @ApiProperty({ required: false }) mobile?: string;
  @Expose() @ApiProperty({ required: false }) profile_picture?: string;
  @Expose() @ApiProperty() is_email_verified!: boolean;
  @Expose() @ApiProperty() is_mobile_verified!: boolean;
  @Expose() @ApiProperty() status!: string;
  @Expose() @ApiProperty({ required: false }) last_login_at?: Date;
  @Expose() @ApiProperty({ required: false }) last_login_ip?: string;
  @Expose() @ApiProperty({ required: false }) last_login_device?: string;
  @Expose() @ApiProperty() created_at!: Date;
  @Expose() @ApiProperty({ required: false }) updated_at?: Date;
}
