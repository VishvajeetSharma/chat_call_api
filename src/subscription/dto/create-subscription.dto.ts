import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsNotEmpty, IsNumber, IsNumberString, IsOptional, IsString, Min } from 'class-validator';
import { PaymentMethod, PaymentStatus } from '../../common/enums';

export class CreateSubscriptionDto {
  @ApiProperty({ description: 'id of the subscriber (users.id)', example: '12' })
  @IsNumberString({}, { message: 'user_id must be a valid numeric id' })
  @IsNotEmpty({ message: 'user_id is required' })
  user_id!: string;

  @ApiProperty({ description: 'id of the purchased plan (master_plans.id)', example: '3' })
  @IsNumberString({}, { message: 'plan_id must be a valid numeric id' })
  @IsNotEmpty({ message: 'plan_id is required' })
  plan_id!: string;

  @ApiPropertyOptional({ description: 'Amount actually paid; defaults to the plan price if omitted' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  amount_paid?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  payment_id?: string;

  @ApiPropertyOptional({ enum: PaymentMethod, default: PaymentMethod.UPI })
  @IsOptional()
  @IsEnum(PaymentMethod)
  payment_method?: PaymentMethod;

  @ApiPropertyOptional({
    enum: PaymentStatus,
    default: PaymentStatus.PAID,
    description: 'Defaults to paid for admin-granted subscriptions',
  })
  @IsOptional()
  @IsEnum(PaymentStatus)
  payment_status?: PaymentStatus;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  auto_renew?: boolean;
}
