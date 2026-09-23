import { ApiProperty } from '@nestjs/swagger';
import { Exclude, Expose, Transform } from 'class-transformer';
import { ReferenceType, TransactionType } from '../../common/enums';

@Exclude()
export class TokenTransactionResponseDto {
  @Expose()
  @Transform(({ value }) => value?.toString())
  @ApiProperty({ type: String, description: 'Transaction ID' })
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
  @Transform(({ value }) => value?.toString())
  @ApiProperty({ type: String, description: 'Token balance ID' })
  token_balance_id!: string;

  @Expose()
  @ApiProperty({ enum: TransactionType, example: TransactionType.DEBIT })
  type!: TransactionType;

  @Expose()
  @ApiProperty({ example: 50, description: 'Token amount involved' })
  amount!: number;

  @Expose()
  @ApiProperty({ example: 1000, description: 'Balance prior to transaction' })
  balance_before!: number;

  @Expose()
  @ApiProperty({ example: 950, description: 'Balance after transaction' })
  balance_after!: number;

  @Expose()
  @ApiProperty({ enum: ReferenceType, required: false, example: ReferenceType.CALL })
  reference_type?: ReferenceType;

  @Expose()
  @ApiProperty({ required: false, example: 'CALL-000123' })
  reference_id?: string;

  @Expose()
  @ApiProperty({ required: false, example: 'Tokens used for call' })
  description?: string;

  @Expose()
  @ApiProperty({ description: 'Transaction timestamp' })
  created_at!: Date;
}
