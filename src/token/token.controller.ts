import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { TokenService } from './token.service';
import { DeductTokenDto } from './dto/deduct-token.dto';
import { RefundTokenDto } from './dto/refund-token.dto';
import { AggregatedTokenBalanceDto } from './dto/token-balance-response.dto';
import { TokenTransactionResponseDto } from './dto/token-transaction-response.dto';
import { ListTokenTransactionsQueryDto } from './dto/list-token-transactions-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ActorTypesGuard } from '../auth/guards/actor-types.guard';
import { ActorTypes } from '../auth/decorators/actor-types.decorator';
import { CurrentActor } from '../auth/decorators/current-actor.decorator';
import { CurrentActorPayload } from '../auth/strategies/jwt.strategy';
import { ActorType } from '../common/enums';

@ApiTags('Tokens')
@ApiBearerAuth('access-token')
@Controller('tokens')
@SkipThrottle({ auth: true })
@UseGuards(JwtAuthGuard, ActorTypesGuard)
export class TokenController {
  constructor(private readonly service: TokenService) {}

  @Get('balance')
  @ActorTypes(ActorType.USER)
  @ApiOperation({ summary: "Get current user's available token balance and active plan details" })
  @ApiOkResponse({ description: 'Token balance fetched successfully', type: AggregatedTokenBalanceDto })
  async getBalance(@CurrentActor() actor: CurrentActorPayload): Promise<{
    success: boolean;
    message: string;
    data: AggregatedTokenBalanceDto;
  }> {
    const data = await this.service.getBalance(actor.id);
    return { success: true, message: 'Token balance fetched successfully', data };
  }

  @Get('transactions')
  @ActorTypes(ActorType.USER)
  @ApiOperation({ summary: "Get current user's token transaction ledger history" })
  @ApiOkResponse({ description: 'Token transactions fetched successfully' })
  async getTransactions(
    @CurrentActor() actor: CurrentActorPayload,
    @Query() query: ListTokenTransactionsQueryDto,
  ) {
    const result = await this.service.getTransactions(actor.id, query);
    return { success: true, message: 'Token transactions fetched successfully', ...result };
  }

  @Post('deduct')
  @HttpCode(HttpStatus.OK)
  @ActorTypes(ActorType.USER, ActorType.ADMIN)
  @ApiOperation({ summary: 'Concurrency-safe token deduction (atomic check-and-decrement with row-level lock)' })
  @ApiOkResponse({ description: 'Tokens deducted successfully', type: TokenTransactionResponseDto })
  @ApiBadRequestResponse({ description: 'Insufficient balance or no active subscription' })
  async deductTokens(
    @CurrentActor() actor: CurrentActorPayload,
    @Body() dto: DeductTokenDto,
  ): Promise<{ success: boolean; message: string; data: TokenTransactionResponseDto }> {
    const data = await this.service.deductTokens(actor.id, dto);
    return { success: true, message: 'Tokens deducted successfully', data };
  }

  @Post('refund')
  @HttpCode(HttpStatus.OK)
  @ActorTypes(ActorType.USER, ActorType.ADMIN)
  @ApiOperation({ summary: 'Refund or adjust tokens back to user balance' })
  @ApiOkResponse({ description: 'Tokens refunded successfully', type: TokenTransactionResponseDto })
  async refundTokens(
    @CurrentActor() actor: CurrentActorPayload,
    @Body() dto: RefundTokenDto,
  ): Promise<{ success: boolean; message: string; data: TokenTransactionResponseDto }> {
    const data = await this.service.refundTokens(actor.id, dto);
    return { success: true, message: 'Tokens refunded successfully', data };
  }
}
