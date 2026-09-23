import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty } from 'class-validator';

export class CreateOrderDto {
  @ApiProperty({ description: 'ID of the master plan to purchase', example: '2' })
  @IsNotEmpty()
  plan_id!: string;
}
