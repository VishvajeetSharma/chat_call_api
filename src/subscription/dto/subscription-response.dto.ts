import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose, Transform } from 'class-transformer';

@Exclude()
export class SubscriptionResponseDto {
  @Expose()
  @Transform(({ value }) => value?.toString())
  @ApiProperty({ type: String })
  id!: string;

  @Expose()
  @Transform(({ value }) => value?.toString())
  @ApiProperty({ type: String })
  user_id!: string;

  @Expose()
  @Transform(({ value }) => value?.toString())
  @ApiProperty({ type: String })
  plan_id!: string;

  @Expose() @ApiProperty() plan_name!: string;
  @Expose() @ApiProperty() amount_paid!: string;
  @Expose() @ApiProperty({ required: false }) payment_id?: string;
  @Expose() @ApiProperty() payment_method!: string;
  @Expose() @ApiProperty() payment_status!: string;
  @Expose() @ApiProperty() total_tokens!: number;
  @Expose() @ApiProperty() remaining_tokens!: number;
  @Expose() @ApiProperty() start_date!: Date;
  @Expose() @ApiProperty() expiry_date!: Date;
  @Expose() @ApiProperty() auto_renew!: boolean;
  @Expose() @ApiProperty() status!: string;
  @Expose() @ApiProperty({ required: false }) cancelled_at?: Date;
  @Expose() @ApiProperty() created_at!: Date;
  @Expose() @ApiProperty({ required: false }) updated_at?: Date;
}
