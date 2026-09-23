import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { PaymentMethod } from '../../common/enums';

export class VerifyPaymentDto {
  @ApiProperty({ description: 'Order ID issued by payment gateway', example: 'order_9a8b7c6d5e4f' })
  @IsNotEmpty()
  @IsString()
  gateway_order_id!: string;

  @ApiProperty({ description: 'Payment ID issued by payment gateway on success', example: 'pay_1a2b3c4d5e' })
  @IsNotEmpty()
  @IsString()
  gateway_payment_id!: string;

  @ApiProperty({ description: 'HMAC signature returned by payment gateway', example: 'd5f6a7...' })
  @IsNotEmpty()
  @IsString()
  gateway_signature!: string;

  @ApiPropertyOptional({
    description: 'Payment method utilized',
    enum: PaymentMethod,
    example: PaymentMethod.UPI,
  })
  @IsOptional()
  @IsEnum(PaymentMethod)
  payment_method?: PaymentMethod;
}
