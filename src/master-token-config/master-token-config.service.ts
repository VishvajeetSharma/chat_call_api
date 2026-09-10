import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMasterTokenConfigDto } from './dto/create-master-token-config.dto';
import { UpdateMasterTokenConfigDto } from './dto/update-master-token-config.dto';
import { MasterTokenConfigResponseDto } from './dto/master-token-config-response.dto';
import { ListMasterTokenConfigQueryDto } from './dto/list-master-token-config-query.dto';
import { ConfigStatus, FeatureName, UsageUnit } from '../common/enums';
import { matchEnumValues } from '../common/utils/enum-search.util';
import { parseId } from '../common/utils/parse-id.util';

@Injectable()
export class MasterTokenConfigService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateMasterTokenConfigDto): Promise<MasterTokenConfigResponseDto> {
    this.validateFeatureUnit(dto.feature_name, dto.usage_unit);
    const existing = await this.prisma.masterTokenConfig.findFirst({
      where: { feature_name: dto.feature_name as any, usage_unit: dto.usage_unit as any },
    });
    if (existing) {
      throw new ConflictException('A usage config for this feature_name and usage_unit already exists');
    }

    let config;
    try {
      config = await this.prisma.masterTokenConfig.create({
        data: {
          feature_name: dto.feature_name as any,
          usage_unit: dto.usage_unit as any,
          token_per_unit: dto.token_per_unit,
          status: (dto.status ?? ConfigStatus.ACTIVE) as any,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A usage config for this feature_name and usage_unit already exists');
      }
      throw error;
    }

    return this.toResponse(config);
  }

  async findAll(query: ListMasterTokenConfigQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const andConditions: Prisma.MasterTokenConfigWhereInput[] = [];

    if (query.feature_name) andConditions.push({ feature_name: query.feature_name as any });
    if (query.usage_unit) andConditions.push({ usage_unit: query.usage_unit as any });
    if (query.status) andConditions.push({ status: query.status as any });

    if (query.search) {
      const featureMatches = matchEnumValues(FeatureName, query.search);
      const unitMatches = matchEnumValues(UsageUnit, query.search);
      if (featureMatches.length === 0 && unitMatches.length === 0) {
        andConditions.push({ id: -1n });
      } else {
        andConditions.push({
          OR: [
            ...(featureMatches.length ? [{ feature_name: { in: featureMatches as any[] } }] : []),
            ...(unitMatches.length ? [{ usage_unit: { in: unitMatches as any[] } }] : []),
          ],
        });
      }
    }

    const where: Prisma.MasterTokenConfigWhereInput = andConditions.length > 0 ? { AND: andConditions } : {};

    const allowedSortFields = ['created_at', 'updated_at', 'token_per_unit', 'feature_name'];
    const sortBy = allowedSortFields.includes(query.sortBy || '') ? query.sortBy! : 'created_at';
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const [total, items] = await this.prisma.$transaction([
      this.prisma.masterTokenConfig.count({ where }),
      this.prisma.masterTokenConfig.findMany({ where, orderBy: { [sortBy]: sortOrder }, skip, take: limit }),
    ]);

    return {
      data: items.map((config) => this.toResponse(config)),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) || 1 },
    };
  }

  async findOne(id: string): Promise<MasterTokenConfigResponseDto> {
    const config = await this.prisma.masterTokenConfig.findUnique({ where: { id: parseId(id) } });
    if (!config) {
      throw new NotFoundException('Usage config not found');
    }
    return this.toResponse(config);
  }

  async update(id: string, dto: UpdateMasterTokenConfigDto): Promise<MasterTokenConfigResponseDto> {
    const configId = parseId(id);
    const config = await this.prisma.masterTokenConfig.findUnique({ where: { id: configId } });
    if (!config) {
      throw new NotFoundException('Usage config not found');
    }

    const nextFeature = dto.feature_name ?? config.feature_name;
    const nextUnit = dto.usage_unit ?? config.usage_unit;
    this.validateFeatureUnit(nextFeature, nextUnit);
    if (dto.feature_name || dto.usage_unit) {
      const clash = await this.prisma.masterTokenConfig.findFirst({
        where: { id: { not: configId }, feature_name: nextFeature as any, usage_unit: nextUnit as any },
      });
      if (clash) {
        throw new ConflictException('A usage config for this feature_name and usage_unit already exists');
      }
    }

    const data: Prisma.MasterTokenConfigUpdateInput = {};
    if (dto.feature_name !== undefined) data.feature_name = dto.feature_name as any;
    if (dto.usage_unit !== undefined) data.usage_unit = dto.usage_unit as any;
    if (dto.token_per_unit !== undefined) data.token_per_unit = dto.token_per_unit;
    if (dto.status !== undefined) data.status = dto.status as any;

    let updated;
    try {
      updated = await this.prisma.masterTokenConfig.update({ where: { id: configId }, data });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A usage config for this feature_name and usage_unit already exists');
      }
      throw error;
    }

    return this.toResponse(updated);
  }

  async remove(id: string): Promise<void> {
    const configId = parseId(id);
    const config = await this.prisma.masterTokenConfig.findUnique({ where: { id: configId } });
    if (!config) {
      throw new NotFoundException('Usage config not found');
    }
    await this.prisma.masterTokenConfig.delete({ where: { id: configId } });
  }

  private validateFeatureUnit(featureName: string, usageUnit: string): void {
    const isChat = featureName === FeatureName.CHAT_MESSAGE;
    const valid = isChat ? usageUnit === UsageUnit.MESSAGE : usageUnit === UsageUnit.MINUTE || usageUnit === UsageUnit.SECOND;
    if (!valid) {
      throw new BadRequestException(
        isChat
          ? 'chat_message can only use the message unit'
          : `${featureName} can only use the minute or second unit`,
      );
    }
  }

  private toResponse(config: { id: bigint; token_per_unit: Prisma.Decimal; [key: string]: unknown }): MasterTokenConfigResponseDto {
    return plainToInstance(
      MasterTokenConfigResponseDto,
      {
        ...config,
        id: config.id.toString(),
        token_per_unit: config.token_per_unit.toString(),
      },
      { excludeExtraneousValues: true },
    );
  }
}
