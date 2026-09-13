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
import { SubscriptionService } from './subscription.service';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { UpdateSubscriptionDto } from './dto/update-subscription.dto';
import { SubscriptionResponseDto } from './dto/subscription-response.dto';
import { TokenBalanceResponseDto } from './dto/token-balance-response.dto';
import { ListSubscriptionsQueryDto } from './dto/list-subscriptions-query.dto';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ActorTypesGuard } from '../auth/guards/actor-types.guard';
import { ActorTypes } from '../auth/decorators/actor-types.decorator';
import { CurrentActor } from '../auth/decorators/current-actor.decorator';
import { CurrentActorPayload } from '../auth/strategies/jwt.strategy';
import { ActorType } from '../common/enums';

@ApiTags('Subscriptions')
@ApiBearerAuth('access-token')
@Controller('subscriptions')
@SkipThrottle({ auth: true }) // Subscription routes don't use the auth throttler
export class SubscriptionController {
  constructor(private readonly service: SubscriptionService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiOperation({ summary: 'Grant a subscription to a user (admin only)' })
  @ApiOkResponse({ description: 'Subscription created successfully', type: SubscriptionResponseDto })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiNotFoundResponse({ description: 'User or plan not found' })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  async create(
    @Body() dto: CreateSubscriptionDto,
  ): Promise<{ success: boolean; message: string; data: SubscriptionResponseDto }> {
    const data = await this.service.create(dto);
    return { success: true, message: 'Subscription created successfully', data };
  }

  @Get()
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiOperation({ summary: 'List all subscriptions with search/sort/filter by status (admin only)' })
  @ApiOkResponse({ description: 'Paginated list of subscriptions' })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  async findAllForAdmin(@Query() query: ListSubscriptionsQueryDto) {
    const result = await this.service.findAllForAdmin(query);
    return { success: true, message: 'Subscriptions fetched successfully', ...result };
  }

  @Get('me/active')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.USER)
  @ApiOperation({ summary: "Get the current user's active subscription" })
  @ApiOkResponse({ description: 'Active subscription fetched successfully', type: SubscriptionResponseDto })
  @ApiNotFoundResponse({ description: 'No active subscription found' })
  async findMyActive(
    @CurrentActor() actor: CurrentActorPayload,
  ): Promise<{ success: boolean; message: string; data: SubscriptionResponseDto }> {
    const data = await this.service.findMyActive(actor.id);
    return { success: true, message: 'Active subscription fetched successfully', data };
  }

  @Get('me/history')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.USER)
  @ApiOperation({ summary: "Get the current user's subscription purchase history" })
  @ApiOkResponse({ description: 'Subscription history fetched successfully' })
  async findMyHistory(@CurrentActor() actor: CurrentActorPayload, @Query() query: PaginationQueryDto) {
    const result = await this.service.findMyHistory(actor.id, query);
    return { success: true, message: 'Subscription history fetched successfully', ...result };
  }

  @Get('me/token-balance')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.USER)
  @ApiOperation({ summary: "Get the current user's remaining token balance" })
  @ApiOkResponse({ description: 'Token balance fetched successfully', type: TokenBalanceResponseDto })
  async getMyTokenBalance(
    @CurrentActor() actor: CurrentActorPayload,
  ): Promise<{ success: boolean; message: string; data: TokenBalanceResponseDto }> {
    const data = await this.service.getMyTokenBalance(actor.id);
    return { success: true, message: 'Token balance fetched successfully', data };
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiOperation({ summary: 'Get subscription details by id (admin only)' })
  @ApiOkResponse({ description: 'Subscription fetched successfully', type: SubscriptionResponseDto })
  @ApiNotFoundResponse({ description: 'Subscription not found' })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  async findOneForAdmin(
    @Param('id') id: string,
  ): Promise<{ success: boolean; message: string; data: SubscriptionResponseDto }> {
    const data = await this.service.findOneForAdmin(id);
    return { success: true, message: 'Subscription fetched successfully', data };
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiOperation({ summary: 'Update a subscription — status, payment_status, tokens, expiry, auto_renew (admin only)' })
  @ApiOkResponse({ description: 'Subscription updated successfully', type: SubscriptionResponseDto })
  @ApiNotFoundResponse({ description: 'Subscription not found' })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateSubscriptionDto,
  ): Promise<{ success: boolean; message: string; data: SubscriptionResponseDto }> {
    const data = await this.service.update(id, dto);
    return { success: true, message: 'Subscription updated successfully', data };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiOperation({ summary: 'Soft-delete a subscription (admin only) — purchase records are never hard-deleted' })
  @ApiOkResponse({ description: 'Subscription deleted successfully' })
  @ApiNotFoundResponse({ description: 'Subscription not found' })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  async remove(@Param('id') id: string): Promise<{ success: boolean; message: string }> {
    await this.service.remove(id);
    return { success: true, message: 'Subscription deleted successfully' };
  }
}
