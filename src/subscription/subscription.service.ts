import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentService } from '../payment/payment.service';
import { parseId } from '../common/utils/parse-id.util';
import { CreateOrderDto } from './dto/create-order.dto';
import { VerifyPaymentDto } from './dto/verify-payment.dto';
import { SubscriptionResponseDto } from './dto/subscription-response.dto';
import { ListSubscriptionsQueryDto } from './dto/list-subscriptions-query.dto';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import {
  PaymentMethod,
  PaymentStatus,
  PlanStatus,
  ReferenceType,
  SubscriptionStatus,
  TransactionType,
} from '../common/enums';
import { TokenBalanceResponseDto } from '../token/dto/token-balance-response.dto';

@Injectable()
export class SubscriptionService {
  private readonly logger = new Logger(SubscriptionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentService: PaymentService,
  ) {}

  /**
   * Public / User endpoint: Returns all active master plans with pre-calculated purchase prices.
   */
  async getActivePlans(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.MasterPlanWhereInput = {
      status: PlanStatus.ACTIVE as any,
      deleted_at: null,
    };

    const [total, plans] = await this.prisma.$transaction([
      this.prisma.masterPlan.count({ where }),
      this.prisma.masterPlan.findMany({
        where,
        orderBy: [{ display_order: 'asc' }, { created_at: 'desc' }],
        skip,
        take: limit,
      }),
    ]);

    const data = plans.map((p) => {
      const originalPrice = Number(p.price);
      const discount = p.discount_percentage ? Number(p.discount_percentage) : 0;
      const purchasePrice =
        discount > 0 ? Math.round((originalPrice - (originalPrice * discount) / 100) * 100) / 100 : originalPrice;

      return {
        id: p.id.toString(),
        plan_name: p.plan_name,
        price: p.price.toString(),
        purchase_price: purchasePrice.toFixed(2),
        tokens: p.tokens,
        validity_days: p.validity_days,
        description: p.description,
        discount_percentage: p.discount_percentage ? p.discount_percentage.toString() : null,
        is_popular: p.is_popular,
        is_recommended: p.is_recommended,
        display_order: p.display_order,
        status: p.status,
      };
    });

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
   * Step 1: Create Purchase Order.
   * Frontend only sends plan_id. Backend validates plan, calculates purchase price,
   * creates gateway order and stores a pending Payment record.
   */
  async createOrder(userId: string, dto: CreateOrderDto) {
    const userBigInt = parseId(userId, 'user_id');
    const planBigInt = parseId(dto.plan_id, 'plan_id');

    const user = await this.prisma.user.findUnique({ where: { id: userBigInt } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const plan = await this.prisma.masterPlan.findUnique({
      where: { id: planBigInt },
    });

    if (!plan || plan.status !== (PlanStatus.ACTIVE as any) || plan.deleted_at !== null) {
      throw new BadRequestException('The selected plan is not currently available for purchase');
    }

    // Calculate final purchase price on backend snapshot rules
    const originalPrice = Number(plan.price);
    const discount = plan.discount_percentage ? Number(plan.discount_percentage) : 0;
    const purchasePrice =
      discount > 0 ? Math.round((originalPrice - (originalPrice * discount) / 100) * 100) / 100 : originalPrice;

    // Create gateway order
    const gatewayOrder = await this.paymentService.createGatewayOrder({
      userId: userBigInt,
      planId: planBigInt,
      amount: purchasePrice,
      currency: 'INR',
    });

    // Save initial pending Payment record
    await this.prisma.payment.create({
      data: {
        user_id: userBigInt,
        amount: purchasePrice,
        currency: gatewayOrder.currency,
        payment_gateway: gatewayOrder.payment_gateway,
        gateway_order_id: gatewayOrder.gateway_order_id,
        status: PaymentStatus.PENDING as any,
      },
    });

    return {
      gateway_order_id: gatewayOrder.gateway_order_id,
      amount: purchasePrice,
      currency: gatewayOrder.currency,
      payment_gateway: gatewayOrder.payment_gateway,
      key_id: gatewayOrder.key_id,
      plan_id: plan.id.toString(),
      plan_name: plan.plan_name,
      plan_price: plan.price.toString(),
      purchase_price: purchasePrice.toFixed(2),
      tokens: plan.tokens,
      validity_days: plan.validity_days,
      discount_percentage: plan.discount_percentage ? plan.discount_percentage.toString() : '0',
    };
  }

  /**
   * Step 2: Payment Verification and Atomic Subscription Activation.
   * Fully idempotent: If already paid, returns existing record.
   * If new, executes atomic database transaction across Payment, Subscription,
   * UserTokenBalance, and TokenTransaction.
   */
  async verifyPayment(userId: string, dto: VerifyPaymentDto): Promise<SubscriptionResponseDto> {
    const userBigInt = parseId(userId, 'user_id');

    // 1. Fetch payment record
    const payment = await this.prisma.payment.findUnique({
      where: { gateway_order_id: dto.gateway_order_id },
      include: {
        subscription: {
          include: {
            token_balances: {
              where: { user_id: userBigInt },
              orderBy: { created_at: 'desc' },
              take: 1,
            },
          },
        },
      },
    });

    if (!payment) {
      throw new NotFoundException('Payment order not found');
    }

    if (payment.user_id !== userBigInt) {
      throw new BadRequestException('Payment order belongs to another user');
    }

    // 2. Idempotency Check: if already paid, return existing subscription
    if (payment.status === (PaymentStatus.PAID as any) && payment.subscription) {
      this.logger.log(`Idempotent payment callback for order ${dto.gateway_order_id}`);
      return this.formatSubscriptionResponse(payment.subscription, payment.subscription.token_balances[0]);
    }

    // 3. Verify gateway signature
    const isValidSignature = this.paymentService.verifyGatewaySignature({
      gateway_order_id: dto.gateway_order_id,
      gateway_payment_id: dto.gateway_payment_id,
      gateway_signature: dto.gateway_signature,
    });

    if (!isValidSignature) {
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.FAILED as any,
          failed_at: new Date(),
          gateway_payment_id: dto.gateway_payment_id,
          gateway_signature: dto.gateway_signature,
        },
      });
      throw new BadRequestException('Payment signature verification failed');
    }

    // 4. Find the matching master plan (we determine this via payment receipt notes or active plans)
    // In our order creation, we find the matching active plan with the snapshot price or latest plan
    const activePlans = await this.prisma.masterPlan.findMany({
      where: { status: PlanStatus.ACTIVE as any, deleted_at: null },
    });

    // Find plan matching payment purchase price
    let selectedPlan = activePlans.find((p) => {
      const orig = Number(p.price);
      const disc = p.discount_percentage ? Number(p.discount_percentage) : 0;
      const pur = disc > 0 ? Math.round((orig - (orig * disc) / 100) * 100) / 100 : orig;
      return Math.abs(pur - Number(payment.amount)) < 0.01;
    });

    if (!selectedPlan && activePlans.length > 0) {
      selectedPlan = activePlans[0];
    }

    if (!selectedPlan) {
      throw new BadRequestException('No active plan configuration found for this payment');
    }

    const now = new Date();
    const endAt = new Date(now.getTime() + selectedPlan.validity_days * 24 * 60 * 60 * 1000);

    // 5. Atomic Multi-table Transaction
    const result = await this.prisma.$transaction(async (tx) => {
      // a. Create Subscription snapshot
      const subscription = await tx.subscription.create({
        data: {
          user_id: userBigInt,
          plan_id: selectedPlan!.id,
          plan_name: selectedPlan!.plan_name,
          plan_price: selectedPlan!.price,
          purchase_price: payment.amount,
          plan_tokens: selectedPlan!.tokens,
          validity_days: selectedPlan!.validity_days,
          discount_percentage: selectedPlan!.discount_percentage,
          start_at: now,
          end_at: endAt,
          status: SubscriptionStatus.ACTIVE as any,
          payment_status: PaymentStatus.PAID as any,
          purchased_at: now,
        },
      });

      // b. Update Payment record
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          subscription_id: subscription.id,
          gateway_payment_id: dto.gateway_payment_id,
          gateway_signature: dto.gateway_signature,
          payment_method: (dto.payment_method || PaymentMethod.UPI) as any,
          status: PaymentStatus.PAID as any,
          paid_at: now,
        },
      });

      // c. Create User Token Balance
      const tokenBalance = await tx.userTokenBalance.create({
        data: {
          user_id: userBigInt,
          subscription_id: subscription.id,
          total_tokens: selectedPlan!.tokens,
          used_tokens: 0,
          remaining_tokens: selectedPlan!.tokens,
        },
      });

      // d. Create Initial Credit Transaction in Ledger
      await tx.tokenTransaction.create({
        data: {
          user_id: userBigInt,
          subscription_id: subscription.id,
          token_balance_id: tokenBalance.id,
          type: TransactionType.CREDIT as any,
          amount: selectedPlan!.tokens,
          balance_before: 0,
          balance_after: selectedPlan!.tokens,
          reference_type: ReferenceType.SUBSCRIPTION as any,
          reference_id: subscription.id.toString(),
          description: `Tokens credited from ${selectedPlan!.plan_name} subscription`,
        },
      });

      return { subscription, tokenBalance };
    });

    return this.formatSubscriptionResponse(result.subscription, result.tokenBalance);
  }

  /**
   * User Endpoint: Get Current Active Subscription.
   */
  async getCurrentActive(userId: string): Promise<SubscriptionResponseDto> {
    const userBigInt = parseId(userId, 'user_id');

    const subscription = await this.prisma.subscription.findFirst({
      where: {
        user_id: userBigInt,
        status: SubscriptionStatus.ACTIVE as any,
        end_at: { gt: new Date() },
      },
      include: {
        token_balances: {
          where: { user_id: userBigInt },
          orderBy: { created_at: 'desc' },
          take: 1,
        },
      },
      orderBy: { created_at: 'desc' },
    });

    if (!subscription) {
      throw new NotFoundException('No active subscription found');
    }

    return this.formatSubscriptionResponse(subscription, subscription.token_balances[0]);
  }

  /**
   * User Endpoint: Get User's Subscription History.
   */
  async getHistory(userId: string, query: PaginationQueryDto) {
    const userBigInt = parseId(userId, 'user_id');
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.SubscriptionWhereInput = { user_id: userBigInt };
    const sortBy = query.sortBy || 'created_at';
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const [total, subscriptions] = await this.prisma.$transaction([
      this.prisma.subscription.count({ where }),
      this.prisma.subscription.findMany({
        where,
        include: {
          token_balances: {
            where: { user_id: userBigInt },
            orderBy: { created_at: 'desc' },
            take: 1,
          },
        },
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
    ]);

    const data = subscriptions.map((s) => this.formatSubscriptionResponse(s, s.token_balances[0]));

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
   * Admin Endpoint: List all subscriptions across users with filters and search.
   */
  async findAllForAdmin(query: ListSubscriptionsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const andConditions: Prisma.SubscriptionWhereInput[] = [];

    if (query.status) andConditions.push({ status: query.status as any });
    if (query.payment_status) andConditions.push({ payment_status: query.payment_status as any });
    if (query.search) {
      andConditions.push({
        OR: [
          { plan_name: { contains: query.search, mode: 'insensitive' } },
          { user: { username: { contains: query.search, mode: 'insensitive' } } },
          { user: { full_name: { contains: query.search, mode: 'insensitive' } } },
          { user: { login: { mobile: { contains: query.search, mode: 'insensitive' } } } },
        ],
      });
    }

    const where: Prisma.SubscriptionWhereInput = andConditions.length > 0 ? { AND: andConditions } : {};
    const sortBy = query.sortBy || 'created_at';
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const [total, subscriptions] = await this.prisma.$transaction([
      this.prisma.subscription.count({ where }),
      this.prisma.subscription.findMany({
        where,
        include: {
          token_balances: {
            orderBy: { created_at: 'desc' },
            take: 1,
          },
        },
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
    ]);

    const data = subscriptions.map((s) => this.formatSubscriptionResponse(s, s.token_balances[0]));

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
   * Admin Endpoint: Get subscription details by ID.
   */
  async findOneForAdmin(id: string): Promise<SubscriptionResponseDto> {
    const subId = parseId(id, 'id');
    const subscription = await this.prisma.subscription.findUnique({
      where: { id: subId },
      include: {
        token_balances: {
          orderBy: { created_at: 'desc' },
          take: 1,
        },
      },
    });

    if (!subscription) {
      throw new NotFoundException('Subscription not found');
    }

    return this.formatSubscriptionResponse(subscription, subscription.token_balances[0]);
  }

  /**
   * Admin Endpoint: Cancel a subscription.
   */
  async cancelSubscription(id: string): Promise<SubscriptionResponseDto> {
    const subId = parseId(id, 'id');
    const subscription = await this.prisma.subscription.findUnique({
      where: { id: subId },
    });

    if (!subscription) {
      throw new NotFoundException('Subscription not found');
    }

    const updated = await this.prisma.subscription.update({
      where: { id: subId },
      data: {
        status: SubscriptionStatus.CANCELLED as any,
      },
      include: {
        token_balances: {
          orderBy: { created_at: 'desc' },
          take: 1,
        },
      },
    });

    return this.formatSubscriptionResponse(updated, updated.token_balances[0]);
  }

  private formatSubscriptionResponse(
    sub: {
      id: bigint;
      user_id: bigint;
      plan_id: bigint;
      plan_name: string;
      plan_price: Prisma.Decimal;
      purchase_price: Prisma.Decimal;
      plan_tokens: number;
      validity_days: number;
      discount_percentage: Prisma.Decimal | null;
      start_at: Date | null;
      end_at: Date | null;
      status: any;
      payment_status: any;
      purchased_at: Date | null;
      created_at: Date;
      updated_at: Date | null;
    },
    tb?: {
      id: bigint;
      user_id: bigint;
      subscription_id: bigint;
      total_tokens: number;
      used_tokens: number;
      remaining_tokens: number;
      created_at: Date;
      updated_at: Date | null;
    },
  ): SubscriptionResponseDto {
    const formattedTokenBalance: TokenBalanceResponseDto | undefined = tb
      ? plainToInstance(
          TokenBalanceResponseDto,
          {
            id: tb.id.toString(),
            user_id: tb.user_id.toString(),
            subscription_id: tb.subscription_id.toString(),
            total_tokens: tb.total_tokens,
            used_tokens: tb.used_tokens,
            remaining_tokens: tb.remaining_tokens,
            is_active: sub.status === SubscriptionStatus.ACTIVE,
            expires_at: sub.end_at,
            created_at: tb.created_at,
            updated_at: tb.updated_at,
          },
          { excludeExtraneousValues: true },
        )
      : undefined;

    return plainToInstance(
      SubscriptionResponseDto,
      {
        id: sub.id.toString(),
        user_id: sub.user_id.toString(),
        plan_id: sub.plan_id.toString(),
        plan_name: sub.plan_name,
        plan_price: sub.plan_price.toString(),
        purchase_price: sub.purchase_price.toString(),
        plan_tokens: sub.plan_tokens,
        validity_days: sub.validity_days,
        discount_percentage: sub.discount_percentage ? sub.discount_percentage.toString() : null,
        start_at: sub.start_at,
        end_at: sub.end_at,
        status: sub.status,
        payment_status: sub.payment_status,
        purchased_at: sub.purchased_at,
        created_at: sub.created_at,
        updated_at: sub.updated_at,
        token_balance: formattedTokenBalance,
      },
      { excludeExtraneousValues: true },
    );
  }
}
