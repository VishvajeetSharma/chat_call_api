import { PartialType } from '@nestjs/swagger';
import { CreateMasterPlanDto } from './create-master-plan.dto';

// status changes go through the dedicated change-status endpoint, not this general update.
export class UpdateMasterPlanDto extends PartialType(CreateMasterPlanDto) {}
