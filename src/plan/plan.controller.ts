import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { PlanService } from './plan.service';
import { CreatePlanDto } from './dto/create-plan.dto';
import { UpdatePlanDto } from './dto/update-plan.dto';
import { PlanResponseDto } from './dto/plan-response.dto';
import { TokenBalanceResponseDto } from './dto/token-balance-response.dto';
import { ListPlansQueryDto } from './dto/list-plans-query.dto';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ActorTypesGuard } from '../auth/guards/actor-types.guard';
import { ActorTypes } from '../auth/decorators/actor-types.decorator';
import { CurrentActor } from '../auth/decorators/current-actor.decorator';
import { CurrentActorPayload } from '../auth/strategies/jwt.strategy';
import { ActorType } from '../common/enums';

@ApiTags('Plans')
@ApiBearerAuth('access-token')
@Controller('plans')
@SkipThrottle({ auth: true })
export class PlanController {
  constructor(private readonly service: PlanService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiOperation({ summary: 'Grant a plan to a user (admin only)' })
  @ApiOkResponse({ description: 'Plan created successfully', type: PlanResponseDto })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiNotFoundResponse({ description: 'User or plan not found' })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  async create(@Body() dto: CreatePlanDto): Promise<{ success: boolean; message: string; data: PlanResponseDto }> {
    const data = await this.service.create(dto);
    return { success: true, message: 'Plan created successfully', data };
  }

  @Get()
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiOperation({ summary: 'List all plans with search/sort/filter by status (admin only)' })
  @ApiOkResponse({ description: 'Paginated list of plans' })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  async findAllForAdmin(@Query() query: ListPlansQueryDto) {
    const result = await this.service.findAllForAdmin(query);
    return { success: true, message: 'Plans fetched successfully', ...result };
  }

  @Get('me/active')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.USER)
  @ApiOperation({ summary: "Get the current user's active plan" })
  @ApiOkResponse({ description: 'Active plan fetched successfully', type: PlanResponseDto })
  @ApiNotFoundResponse({ description: 'No active plan found' })
  async findMyActive(@CurrentActor() actor: CurrentActorPayload): Promise<{ success: boolean; message: string; data: PlanResponseDto }> {
    const data = await this.service.findMyActive(actor.id);
    return { success: true, message: 'Active plan fetched successfully', data };
  }

  @Get('me/history')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.USER)
  @ApiOperation({ summary: "Get the current user's plan purchase history" })
  @ApiOkResponse({ description: 'Plan history fetched successfully' })
  async findMyHistory(@CurrentActor() actor: CurrentActorPayload, @Query() query: PaginationQueryDto) {
    const result = await this.service.findMyHistory(actor.id, query);
    return { success: true, message: 'Plan history fetched successfully', ...result };
  }

  @Get('me/token-balance')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.USER)
  @ApiOperation({ summary: "Get the current user's remaining token balance" })
  @ApiOkResponse({ description: 'Token balance fetched successfully', type: TokenBalanceResponseDto })
  async getMyTokenBalance(@CurrentActor() actor: CurrentActorPayload): Promise<{ success: boolean; message: string; data: TokenBalanceResponseDto }> {
    const data = await this.service.getMyTokenBalance(actor.id);
    return { success: true, message: 'Token balance fetched successfully', data };
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiOperation({ summary: 'Get plan details by id (admin only)' })
  @ApiOkResponse({ description: 'Plan fetched successfully', type: PlanResponseDto })
  @ApiNotFoundResponse({ description: 'Plan not found' })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  async findOneForAdmin(@Param('id') id: string): Promise<{ success: boolean; message: string; data: PlanResponseDto }> {
    const data = await this.service.findOneForAdmin(id);
    return { success: true, message: 'Plan fetched successfully', data };
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiOperation({ summary: 'Update a plan — status, payment_status, tokens, expiry, auto_renew (admin only)' })
  @ApiOkResponse({ description: 'Plan updated successfully', type: PlanResponseDto })
  @ApiNotFoundResponse({ description: 'Plan not found' })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  async update(@Param('id') id: string, @Body() dto: UpdatePlanDto): Promise<{ success: boolean; message: string; data: PlanResponseDto }> {
    const data = await this.service.update(id, dto);
    return { success: true, message: 'Plan updated successfully', data };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiOperation({ summary: 'Cancel a plan (admin only) — purchase records are never hard-deleted' })
  @ApiOkResponse({ description: 'Plan deleted successfully' })
  @ApiNotFoundResponse({ description: 'Plan not found' })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  async remove(@Param('id') id: string): Promise<{ success: boolean; message: string }> {
    await this.service.remove(id);
    return { success: true, message: 'Plan deleted successfully' };
  }
}
