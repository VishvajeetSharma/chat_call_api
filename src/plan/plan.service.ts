import { Injectable, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePlanDto } from './dto/create-plan.dto';
import { UpdatePlanDto } from './dto/update-plan.dto';
import { PlanResponseDto } from './dto/plan-response.dto';
import { TokenBalanceResponseDto } from './dto/token-balance-response.dto';
import { ListPlansQueryDto } from './dto/list-plans-query.dto';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { PaymentMethod, PaymentStatus, PlanStatus, SubscriptionStatus } from '../common/enums';
import { parseId } from '../common/utils/parse-id.util';

@Injectable()
export class PlanService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreatePlanDto): Promise<PlanResponseDto> {
    const userId = parseId(dto.user_id, 'user_id');
    const planId = parseId(dto.plan_id, 'plan_id');

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const plan = await this.prisma.masterPlan.findUnique({ where: { id: planId } });
    if (!plan || plan.status === (PlanStatus.DELETED as any)) throw new NotFoundException('Plan not found');

    const startDate = new Date();
    const expiryDate = new Date(startDate.getTime() + plan.validity_days * 24 * 60 * 60 * 1000);

    const record = await this.prisma.subscription.create({
      data: {
        user_id: userId,
        plan_id: planId,
        plan_name: plan.plan_name,
        amount_paid: dto.amount_paid ?? plan.price,
        payment_id: dto.payment_id,
        payment_method: (dto.payment_method ?? PaymentMethod.UPI) as any,
        payment_status: (dto.payment_status ?? PaymentStatus.PAID) as any,
        total_tokens: plan.tokens,
        remaining_tokens: plan.tokens,
        start_date: startDate,
        expiry_date: expiryDate,
        auto_renew: dto.auto_renew ?? false,
        status: SubscriptionStatus.ACTIVE as any,
      },
    });

    return plainToInstance(PlanResponseDto, record, { excludeExtraneousValues: true });
  }

  async findAllForAdmin(query: ListPlansQueryDto) {
    const andConditions: Prisma.SubscriptionWhereInput[] = [];
    if (query.status) andConditions.push({ status: query.status as any });

    if (query.search) {
      andConditions.push({
        OR: [
          { plan_name: { contains: query.search, mode: 'insensitive' } },
          { payment_id: { contains: query.search, mode: 'insensitive' } },
          { user: { username: { contains: query.search, mode: 'insensitive' } } },
          { user: { login: { mobile: { contains: query.search, mode: 'insensitive' } } } },
        ],
      });
    }

    const where: Prisma.SubscriptionWhereInput = andConditions.length > 0 ? { AND: andConditions } : {};
    return this.paginateAndRespond(where, query, ['created_at', 'updated_at', 'start_date', 'expiry_date', 'amount_paid']);
  }

  async findOneForAdmin(id: string): Promise<PlanResponseDto> {
    const record = await this.prisma.subscription.findUnique({ where: { id: parseId(id) } });
    if (!record) throw new NotFoundException('Plan not found');
    return plainToInstance(PlanResponseDto, record, { excludeExtraneousValues: true });
  }

  async update(id: string, dto: UpdatePlanDto): Promise<PlanResponseDto> {
    const planId = parseId(id);
    const record = await this.prisma.subscription.findUnique({ where: { id: planId } });
    if (!record) throw new NotFoundException('Plan not found');

    const updated = await this.prisma.subscription.update({
      where: { id: planId },
      data: {
        status: dto.status as any,
        payment_status: dto.payment_status as any,
        remaining_tokens: dto.remaining_tokens,
        expiry_date: dto.expiry_date ? new Date(dto.expiry_date) : undefined,
        auto_renew: dto.auto_renew,
        cancelled_at: dto.status === SubscriptionStatus.CANCELLED ? new Date() : undefined,
      },
    });

    return plainToInstance(PlanResponseDto, updated, { excludeExtraneousValues: true });
  }

  async remove(id: string): Promise<void> {
    const planId = parseId(id);
    const record = await this.prisma.subscription.findUnique({ where: { id: planId } });
    if (!record) throw new NotFoundException('Plan not found');
    await this.prisma.subscription.update({
      where: { id: planId },
      data: { status: SubscriptionStatus.CANCELLED as any, cancelled_at: new Date() },
    });
  }

  async findMyHistory(userId: string, query: PaginationQueryDto) {
    const where: Prisma.SubscriptionWhereInput = { user_id: parseId(userId) };
    return this.paginateAndRespond(where, query, ['created_at', 'start_date', 'expiry_date', 'amount_paid']);
  }

  async findMyActive(userId: string): Promise<PlanResponseDto> {
    const record = await this.prisma.subscription.findFirst({
      where: { user_id: parseId(userId), status: SubscriptionStatus.ACTIVE as any, expiry_date: { gt: new Date() } },
      orderBy: { created_at: 'desc' },
    });
    if (!record) throw new NotFoundException('No active plan found');
    return plainToInstance(PlanResponseDto, record, { excludeExtraneousValues: true });
  }

  async getMyTokenBalance(userId: string): Promise<TokenBalanceResponseDto> {
    const record = await this.prisma.subscription.findFirst({
      where: { user_id: parseId(userId), status: SubscriptionStatus.ACTIVE as any, expiry_date: { gt: new Date() } },
      orderBy: { created_at: 'desc' },
    });

    if (!record) return { remaining_tokens: 0, total_tokens: 0, has_active_plan: false };

    return {
      remaining_tokens: record.remaining_tokens,
      total_tokens: record.total_tokens,
      expiry_date: record.expiry_date,
      has_active_plan: true,
    };
  }

  private async paginateAndRespond(
    where: Prisma.SubscriptionWhereInput,
    query: PaginationQueryDto,
    allowedSortFields: string[],
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;
    const sortBy = allowedSortFields.includes(query.sortBy || '') ? query.sortBy! : 'created_at';
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const [total, records] = await this.prisma.$transaction([
      this.prisma.subscription.count({ where }),
      this.prisma.subscription.findMany({ where, orderBy: { [sortBy]: sortOrder }, skip, take: limit }),
    ]);

    return {
      data: records.map((r) => plainToInstance(PlanResponseDto, r, { excludeExtraneousValues: true })),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) || 1 },
    };
  }
}
