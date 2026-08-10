import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class SubscriptionResponseDto {
  @Expose() @ApiProperty() subscription_id: string;
  @Expose() @ApiProperty() user_id: string;
  @Expose() @ApiProperty() plan_id: string;
  @Expose() @ApiProperty() plan_name: string;
  @Expose() @ApiProperty() amount_paid: string;
  @Expose() @ApiProperty({ required: false }) payment_id?: string;
  @Expose() @ApiProperty() payment_method: string;
  @Expose() @ApiProperty() payment_status: string;
  @Expose() @ApiProperty() total_tokens: number;
  @Expose() @ApiProperty() remaining_tokens: number;
  @Expose() @ApiProperty() start_date: Date;
  @Expose() @ApiProperty() expiry_date: Date;
  @Expose() @ApiProperty() auto_renew: boolean;
  @Expose() @ApiProperty() status: string;
  @Expose() @ApiProperty({ required: false }) cancelled_at?: Date;
  @Expose() @ApiProperty() is_deleted: boolean;
  @Expose() @ApiProperty() created_at: Date;
  @Expose() @ApiProperty({ required: false }) updated_at?: Date;
}
