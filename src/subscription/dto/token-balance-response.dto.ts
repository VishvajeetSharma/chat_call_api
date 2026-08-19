import { ApiProperty } from '@nestjs/swagger';

export class TokenBalanceResponseDto {
  @ApiProperty() remaining_tokens!: number;
  @ApiProperty() total_tokens!: number;
  @ApiProperty({ required: false }) expiry_date?: Date;
  @ApiProperty({ description: 'False when the user has no active subscription' }) has_active_subscription!: boolean;
}
