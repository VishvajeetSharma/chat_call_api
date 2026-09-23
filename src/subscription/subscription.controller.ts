import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SubscriptionService } from './subscription.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { VerifyPaymentDto } from './dto/verify-payment.dto';
import { SubscriptionResponseDto } from './dto/subscription-response.dto';
import { ListSubscriptionsQueryDto } from './dto/list-subscriptions-query.dto';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ActorTypesGuard } from '../auth/guards/actor-types.guard';
import { ActorTypes } from '../auth/decorators/actor-types.decorator';
import { CurrentActor } from '../auth/decorators/current-actor.decorator';
import { CurrentActorPayload } from '../auth/strategies/jwt.strategy';
import { ActorType } from '../common/enums';

@ApiTags('Subscriptions')
@Controller('subscriptions')
@SkipThrottle({ auth: true })
export class SubscriptionController {
  constructor(private readonly service: SubscriptionService) {}

  @Get('plans')
  @ApiOperation({ summary: 'Get active subscription plans with calculated purchase price and discount' })
  @ApiOkResponse({ description: 'List of active plans' })
  async getActivePlans(@Query() query: PaginationQueryDto) {
    const result = await this.service.getActivePlans(query);
    return { success: true, message: 'Active plans fetched successfully', ...result };
  }

  @Post('create-order')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.USER)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create purchase order for a plan (generates gateway order ID and pending payment)' })
  @ApiCreatedResponse({ description: 'Order created successfully' })
  @ApiBadRequestResponse({ description: 'Invalid plan or inactive plan' })
  async createOrder(
    @CurrentActor() actor: CurrentActorPayload,
    @Body() dto: CreateOrderDto,
  ) {
    const data = await this.service.createOrder(actor.id, dto);
    return { success: true, message: 'Purchase order created successfully', data };
  }

  @Post('verify-payment')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.USER)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary:
      'Verify gateway payment and atomically activate subscription, initialize token balance & ledger (idempotent)',
  })
  @ApiOkResponse({ description: 'Payment verified and subscription activated', type: SubscriptionResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid payment signature or mismatched order' })
  async verifyPayment(
    @CurrentActor() actor: CurrentActorPayload,
    @Body() dto: VerifyPaymentDto,
  ): Promise<{ success: boolean; message: string; data: SubscriptionResponseDto }> {
    const data = await this.service.verifyPayment(actor.id, dto);
    return { success: true, message: 'Payment verified and subscription activated successfully', data };
  }

  @Get('current')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.USER)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: "Get current user's active subscription and remaining token balance" })
  @ApiOkResponse({ description: 'Active subscription fetched successfully', type: SubscriptionResponseDto })
  @ApiNotFoundResponse({ description: 'No active subscription found' })
  async getCurrentActive(
    @CurrentActor() actor: CurrentActorPayload,
  ): Promise<{ success: boolean; message: string; data: SubscriptionResponseDto }> {
    const data = await this.service.getCurrentActive(actor.id);
    return { success: true, message: 'Active subscription fetched successfully', data };
  }

  @Get('history')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.USER)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: "Get current user's past subscription purchase history" })
  @ApiOkResponse({ description: 'Subscription history fetched successfully' })
  async getHistory(@CurrentActor() actor: CurrentActorPayload, @Query() query: PaginationQueryDto) {
    const result = await this.service.getHistory(actor.id, query);
    return { success: true, message: 'Subscription history fetched successfully', ...result };
  }

  @Get('admin')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'List all subscriptions with search and filters (admin only)' })
  @ApiOkResponse({ description: 'Paginated list of subscriptions' })
  @ApiForbiddenResponse({ description: 'Admin access required' })
  async findAllForAdmin(@Query() query: ListSubscriptionsQueryDto) {
    const result = await this.service.findAllForAdmin(query);
    return { success: true, message: 'Subscriptions fetched successfully', ...result };
  }

  @Get('admin/:id')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get subscription details by id (admin only)' })
  @ApiOkResponse({ description: 'Subscription details', type: SubscriptionResponseDto })
  @ApiNotFoundResponse({ description: 'Subscription not found' })
  async findOneForAdmin(
    @Param('id') id: string,
  ): Promise<{ success: boolean; message: string; data: SubscriptionResponseDto }> {
    const data = await this.service.findOneForAdmin(id);
    return { success: true, message: 'Subscription fetched successfully', data };
  }

  @Patch('admin/:id/cancel')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Cancel a subscription (admin only)' })
  @ApiOkResponse({ description: 'Subscription cancelled successfully', type: SubscriptionResponseDto })
  async cancelSubscription(
    @Param('id') id: string,
  ): Promise<{ success: boolean; message: string; data: SubscriptionResponseDto }> {
    const data = await this.service.cancelSubscription(id);
    return { success: true, message: 'Subscription cancelled successfully', data };
  }
}
