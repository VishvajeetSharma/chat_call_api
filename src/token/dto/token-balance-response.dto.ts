import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose, Transform } from 'class-transformer';

@Exclude()
export class TokenBalanceResponseDto {
  @Expose()
  @Transform(({ value }) => value?.toString())
  @ApiProperty({ type: String, description: 'Token balance record ID' })
  id!: string;

  @Expose()
  @Transform(({ value }) => value?.toString())
  @ApiProperty({ type: String, description: 'User ID' })
  user_id!: string;

  @Expose()
  @Transform(({ value }) => value?.toString())
  @ApiProperty({ type: String, description: 'Subscription ID' })
  subscription_id!: string;

  @Expose()
  @ApiProperty({ example: 1000, description: 'Total tokens allocated in subscription' })
  total_tokens!: number;

  @Expose()
  @ApiProperty({ example: 150, description: 'Tokens consumed so far' })
  used_tokens!: number;

  @Expose()
  @ApiProperty({ example: 850, description: 'Tokens remaining available for use' })
  remaining_tokens!: number;

  @Expose()
  @ApiProperty({ example: true, description: 'Whether the subscription is currently active' })
  is_active!: boolean;

  @Expose()
  @ApiProperty({ required: false, description: 'Subscription validity end date' })
  expires_at?: Date;

  @Expose()
  @ApiProperty({ description: 'Created timestamp' })
  created_at!: Date;

  @Expose()
  @ApiProperty({ required: false, description: 'Last updated timestamp' })
  updated_at?: Date;
}

@Exclude()
export class AggregatedTokenBalanceDto {
  @Expose()
  @ApiProperty({ example: 1000, description: 'Sum of all tokens across active plans' })
  total_tokens!: number;

  @Expose()
  @ApiProperty({ example: 150, description: 'Sum of used tokens across active plans' })
  used_tokens!: number;

  @Expose()
  @ApiProperty({ example: 850, description: 'Total remaining usable tokens' })
  remaining_tokens!: number;

  @Expose()
  @ApiProperty({ example: true, description: 'Whether user has any currently active subscription' })
  has_active_subscription!: boolean;

  @Expose()
  @ApiProperty({ type: [TokenBalanceResponseDto], description: 'Individual per-subscription balance breakdown' })
  balances!: TokenBalanceResponseDto[];
}
