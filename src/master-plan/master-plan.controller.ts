import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { MasterPlanService } from './master-plan.service';
import { CreateMasterPlanDto } from './dto/create-master-plan.dto';
import { UpdateMasterPlanDto } from './dto/update-master-plan.dto';
import { ChangePlanStatusDto } from './dto/change-plan-status.dto';
import { MasterPlanResponseDto } from './dto/master-plan-response.dto';
import { ListMasterPlansQueryDto } from './dto/list-master-plans-query.dto';
import { ListActiveMasterPlansQueryDto } from './dto/list-active-master-plans-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ActorTypesGuard } from '../auth/guards/actor-types.guard';
import { ActorTypes } from '../auth/decorators/actor-types.decorator';
import { ActorType } from '../common/enums';

@ApiTags('Master Plans')
@Controller('master-plans')
@SkipThrottle({ auth: true }) // Master plan routes don't use the auth throttler
export class MasterPlanController {
  constructor(private readonly service: MasterPlanService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create a subscription plan (admin only)' })
  @ApiCreatedResponse({ description: 'Plan created successfully', type: MasterPlanResponseDto })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiConflictResponse({ description: 'plan_name already exists' })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  async create(
    @Body() dto: CreateMasterPlanDto,
  ): Promise<{ success: boolean; message: string; data: MasterPlanResponseDto }> {
    const data = await this.service.create(dto);
    return { success: true, message: 'Plan created successfully', data };
  }

  @Get()
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'List all plans regardless of status, with search/sort/filter (admin only)' })
  @ApiOkResponse({ description: 'Paginated list of plans' })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  async findAllForAdmin(@Query() query: ListMasterPlansQueryDto) {
    const result = await this.service.findAllForAdmin(query);
    return { success: true, message: 'Plans fetched successfully', ...result };
  }

  @Get('active')
  @ApiOperation({ summary: 'List only active plans with search/sort/filter (public)' })
  @ApiOkResponse({ description: 'Paginated list of active plans' })
  async findActive(@Query() query: ListActiveMasterPlansQueryDto) {
    const result = await this.service.findActive(query);
    return { success: true, message: 'Active plans fetched successfully', ...result };
  }

  @Get('active/:id')
  @ApiOperation({ summary: 'Get a single active plan by id (public)' })
  @ApiOkResponse({ description: 'Plan fetched successfully', type: MasterPlanResponseDto })
  @ApiNotFoundResponse({ description: 'Plan not found or not active' })
  async findOneActive(
    @Param('id') id: string,
  ): Promise<{ success: boolean; message: string; data: MasterPlanResponseDto }> {
    const data = await this.service.findOneActive(id);
    return { success: true, message: 'Plan fetched successfully', data };
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get plan details regardless of status (admin only)' })
  @ApiOkResponse({ description: 'Plan fetched successfully', type: MasterPlanResponseDto })
  @ApiNotFoundResponse({ description: 'Plan not found' })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  async findOneForAdmin(
    @Param('id') id: string,
  ): Promise<{ success: boolean; message: string; data: MasterPlanResponseDto }> {
    const data = await this.service.findOneForAdmin(id);
    return { success: true, message: 'Plan fetched successfully', data };
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update plan fields (admin only) — use PATCH :id/status to change status' })
  @ApiOkResponse({ description: 'Plan updated successfully', type: MasterPlanResponseDto })
  @ApiNotFoundResponse({ description: 'Plan not found' })
  @ApiConflictResponse({ description: 'plan_name already exists' })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateMasterPlanDto,
  ): Promise<{ success: boolean; message: string; data: MasterPlanResponseDto }> {
    const data = await this.service.update(id, dto);
    return { success: true, message: 'Plan updated successfully', data };
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Change a plan\'s status (admin only)' })
  @ApiOkResponse({ description: 'Plan status updated successfully', type: MasterPlanResponseDto })
  @ApiNotFoundResponse({ description: 'Plan not found' })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  async changeStatus(
    @Param('id') id: string,
    @Body() dto: ChangePlanStatusDto,
  ): Promise<{ success: boolean; message: string; data: MasterPlanResponseDto }> {
    const data = await this.service.changeStatus(id, dto);
    return { success: true, message: 'Plan status updated successfully', data };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Soft-delete a plan (admin only) — sets status to deleted, does not remove the row' })
  @ApiOkResponse({ description: 'Plan deleted successfully' })
  @ApiNotFoundResponse({ description: 'Plan not found' })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  async remove(@Param('id') id: string): Promise<{ success: boolean; message: string }> {
    await this.service.remove(id);
    return { success: true, message: 'Plan deleted successfully' };
  }
}
