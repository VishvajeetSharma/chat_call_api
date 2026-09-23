import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose, Transform } from 'class-transformer';
import { PaymentStatus, SubscriptionStatus } from '../../common/enums';
import { TokenBalanceResponseDto } from '../../token/dto/token-balance-response.dto';

@Exclude()
export class SubscriptionResponseDto {
  @Expose()
  @Transform(({ value }) => value?.toString())
  @ApiProperty({ type: String, description: 'Subscription ID' })
  id!: string;

  @Expose()
  @Transform(({ value }) => value?.toString())
  @ApiProperty({ type: String, description: 'User ID' })
  user_id!: string;

  @Expose()
  @Transform(({ value }) => value?.toString())
  @ApiProperty({ type: String, description: 'Master Plan ID' })
  plan_id!: string;

  @Expose()
  @ApiProperty({ example: 'Gold Monthly', description: 'Snapshot plan name' })
  plan_name!: string;

  @Expose()
  @Transform(({ value }) => value?.toString())
  @ApiProperty({ example: '399.00', description: 'Original plan price snapshot' })
  plan_price!: string;

  @Expose()
  @Transform(({ value }) => value?.toString())
  @ApiProperty({ example: '367.08', description: 'Actual purchase price paid snapshot' })
  purchase_price!: string;

  @Expose()
  @ApiProperty({ example: 1000, description: 'Snapshot tokens included in plan' })
  plan_tokens!: number;

  @Expose()
  @ApiProperty({ example: 30, description: 'Validity duration in days' })
  validity_days!: number;

  @Expose()
  @Transform(({ value }) => value?.toString())
  @ApiProperty({ required: false, example: '8.00', description: 'Discount percentage applied snapshot' })
  discount_percentage?: string;

  @Expose()
  @ApiProperty({ required: false, description: 'Subscription start timestamp (UTC)' })
  start_at?: Date;

  @Expose()
  @ApiProperty({ required: false, description: 'Subscription expiry timestamp (UTC)' })
  end_at?: Date;

  @Expose()
  @ApiProperty({ enum: SubscriptionStatus, example: SubscriptionStatus.ACTIVE })
  status!: SubscriptionStatus;

  @Expose()
  @ApiProperty({ enum: PaymentStatus, example: PaymentStatus.PAID })
  payment_status!: PaymentStatus;

  @Expose()
  @ApiProperty({ required: false, description: 'Payment completion timestamp (UTC)' })
  purchased_at?: Date;

  @Expose()
  @ApiProperty({ description: 'Created timestamp' })
  created_at!: Date;

  @Expose()
  @ApiProperty({ required: false, description: 'Updated timestamp' })
  updated_at?: Date;

  @Expose()
  @ApiProperty({ type: () => TokenBalanceResponseDto, required: false, description: 'Associated token balance' })
  token_balance?: TokenBalanceResponseDto;
}
