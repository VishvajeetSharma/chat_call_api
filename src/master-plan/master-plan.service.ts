import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { parseId } from '../common/utils/parse-id.util';
import { CreateMasterPlanDto } from './dto/create-master-plan.dto';
import { UpdateMasterPlanDto } from './dto/update-master-plan.dto';
import { ChangePlanStatusDto } from './dto/change-plan-status.dto';
import { MasterPlanResponseDto } from './dto/master-plan-response.dto';
import { ListMasterPlansQueryDto } from './dto/list-master-plans-query.dto';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { PlanStatus } from '../common/enums';

@Injectable()
export class MasterPlanService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateMasterPlanDto): Promise<MasterPlanResponseDto> {
    const existing = await this.prisma.masterPlan.findUnique({ where: { plan_name: dto.plan_name } });
    if (existing) {
      throw new ConflictException('plan_name already exists');
    }

    const plan = await this.prisma.masterPlan.create({
      data: {
        plan_name: dto.plan_name,
        price: dto.price,
        tokens: dto.tokens,
        validity_days: dto.validity_days,
        description: dto.description,
        discount_percentage: dto.discount_percentage,
        is_popular: dto.is_popular ?? false,
        is_recommended: dto.is_recommended ?? false,
        display_order: dto.display_order ?? 0,
      },
    });

    return plainToInstance(MasterPlanResponseDto, plan, { excludeExtraneousValues: true });
  }

  /** Admin listing: every status, with optional status filter + search across plan_name/description. */
  async findAllForAdmin(query: ListMasterPlansQueryDto) {
    const andConditions: Prisma.MasterPlanWhereInput[] = [];
    if (query.status) andConditions.push({ status: query.status as any });

    return this.paginate(query, andConditions, ['created_at', 'updated_at', 'price', 'display_order', 'plan_name']);
  }

  /** Public/user listing: active plans only, never exposes inactive or deleted plans. */
  async findActive(query: PaginationQueryDto) {
    const andConditions: Prisma.MasterPlanWhereInput[] = [{ status: PlanStatus.ACTIVE as any }];
    return this.paginate(query, andConditions, ['created_at', 'price', 'display_order', 'plan_name'], 'display_order');
  }

  private async paginate(
    query: PaginationQueryDto,
    andConditions: Prisma.MasterPlanWhereInput[],
    allowedSortFields: string[],
    defaultSort = 'created_at',
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    if (query.search) {
      andConditions.push({
        OR: [
          { plan_name: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
        ],
      });
    }

    const where: Prisma.MasterPlanWhereInput = andConditions.length > 0 ? { AND: andConditions } : {};
    const sortBy = allowedSortFields.includes(query.sortBy || '') ? query.sortBy! : defaultSort;
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const [total, plans] = await this.prisma.$transaction([
      this.prisma.masterPlan.count({ where }),
      this.prisma.masterPlan.findMany({ where, orderBy: { [sortBy]: sortOrder }, skip, take: limit }),
    ]);

    return {
      data: plans.map((p) => plainToInstance(MasterPlanResponseDto, p, { excludeExtraneousValues: true })),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) || 1 },
    };
  }

  /** Admin details view — any status. */
  async findOneForAdmin(id: string): Promise<MasterPlanResponseDto> {
    const plan = await this.prisma.masterPlan.findUnique({ where: { id: parseId(id) } });
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }
    return plainToInstance(MasterPlanResponseDto, plan, { excludeExtraneousValues: true });
  }

  /** Public details view — only ever resolves an active plan. */
  async findOneActive(id: string): Promise<MasterPlanResponseDto> {
    const plan = await this.prisma.masterPlan.findUnique({ where: { id: parseId(id) } });
    if (!plan || plan.status !== PlanStatus.ACTIVE) {
      throw new NotFoundException('Plan not found');
    }
    return plainToInstance(MasterPlanResponseDto, plan, { excludeExtraneousValues: true });
  }

  async update(id: string, dto: UpdateMasterPlanDto): Promise<MasterPlanResponseDto> {
    const plan = await this.prisma.masterPlan.findUnique({ where: { id: parseId(id) } });
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    if (dto.plan_name && dto.plan_name !== plan.plan_name) {
      const clash = await this.prisma.masterPlan.findUnique({ where: { plan_name: dto.plan_name } });
      if (clash) {
        throw new ConflictException('plan_name already exists');
      }
    }

    const updated = await this.prisma.masterPlan.update({
      where: { id: parseId(id) },
      data: {
        plan_name: dto.plan_name,
        price: dto.price,
        tokens: dto.tokens,
        validity_days: dto.validity_days,
        description: dto.description,
        discount_percentage: dto.discount_percentage,
        is_popular: dto.is_popular,
        is_recommended: dto.is_recommended,
        display_order: dto.display_order,
      },
    });

    return plainToInstance(MasterPlanResponseDto, updated, { excludeExtraneousValues: true });
  }

  async changeStatus(id: string, dto: ChangePlanStatusDto): Promise<MasterPlanResponseDto> {
    const plan = await this.prisma.masterPlan.findUnique({ where: { id: parseId(id) } });
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    const updated = await this.prisma.masterPlan.update({
      where: { id: parseId(id) },
      data: {
        status: dto.status as any,
        deleted_at: dto.status === PlanStatus.DELETED ? new Date() : null,
      },
    });

    return plainToInstance(MasterPlanResponseDto, updated, { excludeExtraneousValues: true });
  }

  /** Soft delete: status -> deleted, deleted_at stamped. Never a hard delete (subscriptions reference plan_id). */
  async remove(id: string): Promise<void> {
    const plan = await this.prisma.masterPlan.findUnique({ where: { id: parseId(id) } });
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }
    await this.prisma.masterPlan.update({
      where: { id: parseId(id) },
      data: { status: PlanStatus.DELETED as any, deleted_at: new Date() },
    });
  }
}
