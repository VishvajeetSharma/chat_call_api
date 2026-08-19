import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose, Transform } from 'class-transformer';

@Exclude()
export class MasterPlanResponseDto {
  @Expose()
  @Transform(({ value }) => value?.toString())
  @ApiProperty({ type: String })
  id!: string;

  @Expose() @ApiProperty() plan_name!: string;
  @Expose() @ApiProperty() price!: string;
  @Expose() @ApiProperty() tokens!: number;
  @Expose() @ApiProperty() validity_days!: number;
  @Expose() @ApiProperty({ required: false }) description?: string;
  @Expose() @ApiProperty({ required: false }) discount_percentage?: string;
  @Expose() @ApiProperty() is_popular!: boolean;
  @Expose() @ApiProperty() is_recommended!: boolean;
  @Expose() @ApiProperty() display_order!: number;
  @Expose() @ApiProperty() status!: string;
  @Expose() @ApiProperty() created_at!: Date;
  @Expose() @ApiProperty({ required: false }) updated_at?: Date;
  @Expose() @ApiProperty({ required: false }) deleted_at?: Date;
}
