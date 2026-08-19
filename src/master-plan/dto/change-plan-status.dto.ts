import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty } from 'class-validator';
import { PlanStatus } from '../../common/enums';

export class ChangePlanStatusDto {
  @ApiProperty({ enum: PlanStatus, example: PlanStatus.ACTIVE })
  @IsEnum(PlanStatus, { message: 'status must be one of: active, inactive, deleted' })
  @IsNotEmpty({ message: 'status is required' })
  status!: PlanStatus;
}
