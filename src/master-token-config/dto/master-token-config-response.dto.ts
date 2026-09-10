import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose, Transform } from 'class-transformer';

@Exclude()
export class MasterTokenConfigResponseDto {
  @Expose()
  @Transform(({ value }) => value?.toString())
  @ApiProperty({ type: String })
  id!: string;

  @Expose() @ApiProperty() feature_name!: string;
  @Expose() @ApiProperty() usage_unit!: string;
  @Expose()
  @Transform(({ value }) => value?.toString())
  @ApiProperty({ type: String, example: '2.50' })
  token_per_unit!: string;
  @Expose() @ApiProperty() status!: string;
  @Expose() @ApiProperty() created_at!: Date;
  @Expose() @ApiProperty({ required: false }) updated_at?: Date;
}
