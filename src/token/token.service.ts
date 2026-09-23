import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { parseId } from '../common/utils/parse-id.util';
import { DeductTokenDto } from './dto/deduct-token.dto';
import { RefundTokenDto } from './dto/refund-token.dto';
import { AggregatedTokenBalanceDto, TokenBalanceResponseDto } from './dto/token-balance-response.dto';
import { TokenTransactionResponseDto } from './dto/token-transaction-response.dto';
import { ListTokenTransactionsQueryDto } from './dto/list-token-transactions-query.dto';
import { ReferenceType, SubscriptionStatus, TransactionType } from '../common/enums';

interface RawBalanceRecord {
  id: bigint;
  user_id: bigint;
  subscription_id: bigint;
  total_tokens: number;
  used_tokens: number;
  remaining_tokens: number;
  created_at: Date;
  updated_at: Date | null;
}

@Injectable()
export class TokenService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Retrieves the current aggregated token balance and per-subscription breakdown for a user.
   */
  async getBalance(userId: string): Promise<AggregatedTokenBalanceDto> {
    const userBigInt = parseId(userId, 'user_id');

    const balances = await this.prisma.userTokenBalance.findMany({
      where: {
        user_id: userBigInt,
        subscription: {
          status: SubscriptionStatus.ACTIVE as any,
          end_at: { gt: new Date() },
        },
      },
      include: {
        subscription: {
          select: {
            end_at: true,
            status: true,
          },
        },
      },
      orderBy: { created_at: 'asc' },
    });

    let totalTokens = 0;
    let usedTokens = 0;
    let remainingTokens = 0;

    const formattedBalances: TokenBalanceResponseDto[] = balances.map((b) => {
      totalTokens += b.total_tokens;
      usedTokens += b.used_tokens;
      remainingTokens += b.remaining_tokens;

      return plainToInstance(
        TokenBalanceResponseDto,
        {
          id: b.id.toString(),
          user_id: b.user_id.toString(),
          subscription_id: b.subscription_id.toString(),
          total_tokens: b.total_tokens,
          used_tokens: b.used_tokens,
          remaining_tokens: b.remaining_tokens,
          is_active: b.subscription.status === SubscriptionStatus.ACTIVE,
          expires_at: b.subscription.end_at,
          created_at: b.created_at,
          updated_at: b.updated_at,
        },
        { excludeExtraneousValues: true },
      );
    });

    return {
      total_tokens: totalTokens,
      used_tokens: usedTokens,
      remaining_tokens: remainingTokens,
      has_active_subscription: formattedBalances.length > 0,
      balances: formattedBalances,
    };
  }

  /**
   * Paginated token transaction ledger history for a user.
   */
  async getTransactions(userId: string, query: ListTokenTransactionsQueryDto) {
    const userBigInt = parseId(userId, 'user_id');
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const andConditions: Prisma.TokenTransactionWhereInput[] = [{ user_id: userBigInt }];

    if (query.type) andConditions.push({ type: query.type as any });
    if (query.reference_type) andConditions.push({ reference_type: query.reference_type as any });
    if (query.subscription_id) {
      andConditions.push({ subscription_id: parseId(query.subscription_id, 'subscription_id') });
    }

    const where: Prisma.TokenTransactionWhereInput = { AND: andConditions };
    const sortBy = query.sortBy || 'created_at';
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const [total, transactions] = await this.prisma.$transaction([
      this.prisma.tokenTransaction.count({ where }),
      this.prisma.tokenTransaction.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
    ]);

    const data = transactions.map((t) =>
      plainToInstance(
        TokenTransactionResponseDto,
        {
          id: t.id.toString(),
          user_id: t.user_id.toString(),
          subscription_id: t.subscription_id.toString(),
          token_balance_id: t.token_balance_id.toString(),
          type: t.type,
          amount: t.amount,
          balance_before: t.balance_before,
          balance_after: t.balance_after,
          reference_type: t.reference_type,
          reference_id: t.reference_id,
          description: t.description,
          created_at: t.created_at,
        },
        { excludeExtraneousValues: true },
      ),
    );

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Concurrency-Safe Token Deduction using PostgreSQL Row-Level Lock (`SELECT ... FOR UPDATE`).
   * Guarantees atomic check-and-decrement across simultaneous requests (e.g. concurrent calls/chats).
   */
  async deductTokens(userId: string, dto: DeductTokenDto): Promise<TokenTransactionResponseDto> {
    const userBigInt = parseId(userId, 'user_id');

    return this.prisma.$transaction(async (tx) => {
      // Acquire exclusive row-level lock on the earliest active balance that has enough remaining tokens
      const eligibleBalances = await tx.$queryRaw<RawBalanceRecord[]>`
        SELECT tb.id, tb.user_id, tb.subscription_id, tb.total_tokens, tb.used_tokens, tb.remaining_tokens, tb.created_at, tb.updated_at
        FROM user_token_balances tb
        INNER JOIN subscriptions s ON s.id = tb.subscription_id
        WHERE tb.user_id = ${userBigInt}
          AND s.status = 'active'
          AND s.end_at > NOW()
          AND tb.remaining_tokens >= ${dto.amount}
        ORDER BY tb.created_at ASC
        LIMIT 1
        FOR UPDATE
      `;

      if (!eligibleBalances || eligibleBalances.length === 0) {
        throw new BadRequestException('Insufficient token balance or no active subscription available');
      }

      const balance = eligibleBalances[0];
      const balanceBefore = balance.remaining_tokens;
      const balanceAfter = balanceBefore - dto.amount;
      const newUsedTokens = balance.used_tokens + dto.amount;

      // Atomically update balance
      await tx.userTokenBalance.update({
        where: { id: balance.id },
        data: {
          used_tokens: newUsedTokens,
          remaining_tokens: balanceAfter,
        },
      });

      // Insert transaction ledger record
      const txn = await tx.tokenTransaction.create({
        data: {
          user_id: userBigInt,
          subscription_id: balance.subscription_id,
          token_balance_id: balance.id,
          type: TransactionType.DEBIT as any,
          amount: dto.amount,
          balance_before: balanceBefore,
          balance_after: balanceAfter,
          reference_type: dto.reference_type as any,
          reference_id: dto.reference_id,
          description: dto.description || `Tokens used for ${dto.reference_type}`,
        },
      });

      return plainToInstance(
        TokenTransactionResponseDto,
        {
          id: txn.id.toString(),
          user_id: txn.user_id.toString(),
          subscription_id: txn.subscription_id.toString(),
          token_balance_id: txn.token_balance_id.toString(),
          type: txn.type,
          amount: txn.amount,
          balance_before: txn.balance_before,
          balance_after: txn.balance_after,
          reference_type: txn.reference_type,
          reference_id: txn.reference_id,
          description: txn.description,
          created_at: txn.created_at,
        },
        { excludeExtraneousValues: true },
      );
    });
  }

  /**
   * Concurrency-Safe Token Refund / Credit.
   */
  async refundTokens(userId: string, dto: RefundTokenDto): Promise<TokenTransactionResponseDto> {
    const userBigInt = parseId(userId, 'user_id');

    return this.prisma.$transaction(async (tx) => {
      // Find the most recent active or last updated balance record for update
      const balances = await tx.$queryRaw<RawBalanceRecord[]>`
        SELECT tb.id, tb.user_id, tb.subscription_id, tb.total_tokens, tb.used_tokens, tb.remaining_tokens, tb.created_at, tb.updated_at
        FROM user_token_balances tb
        INNER JOIN subscriptions s ON s.id = tb.subscription_id
        WHERE tb.user_id = ${userBigInt}
          AND s.status = 'active'
        ORDER BY tb.created_at DESC
        LIMIT 1
        FOR UPDATE
      `;

      if (!balances || balances.length === 0) {
        throw new NotFoundException('No active token balance record found to refund into');
      }

      const balance = balances[0];
      const balanceBefore = balance.remaining_tokens;
      const balanceAfter = balanceBefore + dto.amount;
      const newUsedTokens = Math.max(0, balance.used_tokens - dto.amount);

      await tx.userTokenBalance.update({
        where: { id: balance.id },
        data: {
          used_tokens: newUsedTokens,
          remaining_tokens: balanceAfter,
        },
      });

      const txn = await tx.tokenTransaction.create({
        data: {
          user_id: userBigInt,
          subscription_id: balance.subscription_id,
          token_balance_id: balance.id,
          type: TransactionType.REFUND as any,
          amount: dto.amount,
          balance_before: balanceBefore,
          balance_after: balanceAfter,
          reference_type: (dto.reference_type || ReferenceType.REFUND) as any,
          reference_id: dto.reference_id,
          description: dto.description || 'Tokens refunded',
        },
      });

      return plainToInstance(
        TokenTransactionResponseDto,
        {
          id: txn.id.toString(),
          user_id: txn.user_id.toString(),
          subscription_id: txn.subscription_id.toString(),
          token_balance_id: txn.token_balance_id.toString(),
          type: txn.type,
          amount: txn.amount,
          balance_before: txn.balance_before,
          balance_after: txn.balance_after,
          reference_type: txn.reference_type,
          reference_id: txn.reference_id,
          description: txn.description,
          created_at: txn.created_at,
        },
        { excludeExtraneousValues: true },
      );
    });
  }
}
