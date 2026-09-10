import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { parseId } from '../common/utils/parse-id.util';
import { CreateMasterPlanDto } from './dto/create-master-plan.dto';
import { UpdateMasterPlanDto } from './dto/update-master-plan.dto';
import { ChangePlanStatusDto } from './dto/change-plan-status.dto';
import { MasterPlanResponseDto } from './dto/master-plan-response.dto';
import { ListMasterPlansQueryDto } from './dto/list-master-plans-query.dto';
import { ListActiveMasterPlansQueryDto } from './dto/list-active-master-plans-query.dto';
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

    let plan;
    try {
      plan = await this.prisma.masterPlan.create({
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
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('plan_name already exists');
      }
      throw error;
    }

    return this.toResponse(plan);
  }

  /** Admin listing: every status, with optional status filter + search across plan_name/description. */
  async findAllForAdmin(query: ListMasterPlansQueryDto) {
    if (query.min_price !== undefined && query.max_price !== undefined && query.min_price > query.max_price) {
      throw new BadRequestException('min_price cannot be greater than max_price');
    }

    const andConditions: Prisma.MasterPlanWhereInput[] = [];
    if (query.status) andConditions.push({ status: query.status as any });
    if (query.is_popular !== undefined) andConditions.push({ is_popular: query.is_popular });
    if (query.is_recommended !== undefined) andConditions.push({ is_recommended: query.is_recommended });
    if (query.min_price !== undefined || query.max_price !== undefined) {
      andConditions.push({
        price: {
          gte: query.min_price,
          lte: query.max_price,
        },
      });
    }

    return this.paginate(
      query,
      andConditions,
      [
        'created_at',
        'updated_at',
        'price',
        'tokens',
        'validity_days',
        'discount_percentage',
        'display_order',
        'plan_name',
        'is_popular',
        'is_recommended',
      ],
      'display_order',
    );
  }

  /** Public/user listing: active plans only, never exposes inactive or deleted plans. */
  async findActive(query: ListActiveMasterPlansQueryDto) {
    if (query.min_price !== undefined && query.max_price !== undefined && query.min_price > query.max_price) {
      throw new BadRequestException('min_price cannot be greater than max_price');
    }

    const andConditions: Prisma.MasterPlanWhereInput[] = [{ status: PlanStatus.ACTIVE as any }];
    if (query.is_popular !== undefined) andConditions.push({ is_popular: query.is_popular });
    if (query.is_recommended !== undefined) andConditions.push({ is_recommended: query.is_recommended });
    if (query.min_price !== undefined || query.max_price !== undefined) {
      andConditions.push({
        price: {
          gte: query.min_price,
          lte: query.max_price,
        },
      });
    }

    return this.paginate(
      query,
      andConditions,
      [
        'created_at',
        'updated_at',
        'price',
        'tokens',
        'validity_days',
        'discount_percentage',
        'display_order',
        'plan_name',
        'is_popular',
        'is_recommended',
      ],
      'display_order',
    );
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

    const search = query.search?.trim();
    if (search) {
      andConditions.push({
        OR: [
          { plan_name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ],
      });
    }

    const where: Prisma.MasterPlanWhereInput = andConditions.length > 0 ? { AND: andConditions } : {};
    const sortBy = allowedSortFields.includes(query.sortBy || '') ? query.sortBy! : defaultSort;
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const [total, plans] = await this.prisma.$transaction([
      this.prisma.masterPlan.count({ where }),
      this.prisma.masterPlan.findMany({
        where,
        orderBy: [{ [sortBy]: sortOrder }, { id: 'asc' }],
        skip,
        take: limit,
      }),
    ]);

    return {
      data: plans.map((plan) => this.toResponse(plan)),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) || 1 },
    };
  }

  /** Admin details view — any status. */
  async findOneForAdmin(id: string): Promise<MasterPlanResponseDto> {
    const plan = await this.prisma.masterPlan.findUnique({ where: { id: parseId(id) } });
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }
    return this.toResponse(plan);
  }

  /** Public details view — only ever resolves an active plan. */
  async findOneActive(id: string): Promise<MasterPlanResponseDto> {
    const plan = await this.prisma.masterPlan.findUnique({ where: { id: parseId(id) } });
    if (!plan || plan.status !== PlanStatus.ACTIVE) {
      throw new NotFoundException('Plan not found');
    }
    return this.toResponse(plan);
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

    const data: Prisma.MasterPlanUpdateInput = {};
    if (dto.plan_name !== undefined) data.plan_name = dto.plan_name;
    if (dto.price !== undefined) data.price = dto.price;
    if (dto.tokens !== undefined) data.tokens = dto.tokens;
    if (dto.validity_days !== undefined) data.validity_days = dto.validity_days;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.discount_percentage !== undefined) data.discount_percentage = dto.discount_percentage;
    if (dto.is_popular !== undefined) data.is_popular = dto.is_popular;
    if (dto.is_recommended !== undefined) data.is_recommended = dto.is_recommended;
    if (dto.display_order !== undefined) data.display_order = dto.display_order;

    let updated;
    try {
      updated = await this.prisma.masterPlan.update({ where: { id: parseId(id) }, data });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('plan_name already exists');
      }
      throw error;
    }

    return this.toResponse(updated);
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

    return this.toResponse(updated);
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

  private toResponse(plan: {
    id: bigint;
    price: Prisma.Decimal;
    discount_percentage: Prisma.Decimal | null;
    [key: string]: unknown;
  }): MasterPlanResponseDto {
    return plainToInstance(
      MasterPlanResponseDto,
      {
        ...plan,
        id: plan.id.toString(),
        price: plan.price.toString(),
        discount_percentage: plan.discount_percentage?.toString(),
      },
      { excludeExtraneousValues: true },
    );
  }
}
