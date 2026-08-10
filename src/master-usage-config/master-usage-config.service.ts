import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMasterUsageConfigDto } from './dto/create-master-usage-config.dto';
import { UpdateMasterUsageConfigDto } from './dto/update-master-usage-config.dto';
import { MasterUsageConfigResponseDto } from './dto/master-usage-config-response.dto';
import { ListMasterUsageConfigQueryDto } from './dto/list-master-usage-config-query.dto';
import { ConfigStatus, FeatureName, UsageUnit } from '../common/enums';
import { matchEnumValues } from '../common/utils/enum-search.util';

@Injectable()
export class MasterUsageConfigService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateMasterUsageConfigDto): Promise<MasterUsageConfigResponseDto> {
    // Same feature_name + usage_unit combination configured twice would be ambiguous for billing.
    const existing = await this.prisma.masterUsageConfig.findFirst({
      where: { feature_name: dto.feature_name as any, usage_unit: dto.usage_unit as any },
    });
    if (existing) {
      throw new ConflictException('A usage config for this feature_name and usage_unit already exists');
    }

    const config = await this.prisma.masterUsageConfig.create({
      data: {
        feature_name: dto.feature_name as any,
        usage_unit: dto.usage_unit as any,
        token_per_unit: dto.token_per_unit,
        status: (dto.status ?? ConfigStatus.ACTIVE) as any,
      },
    });

    return plainToInstance(MasterUsageConfigResponseDto, config, { excludeExtraneousValues: true });
  }

  async findAll(query: ListMasterUsageConfigQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const andConditions: Prisma.MasterUsageConfigWhereInput[] = [];

    if (query.feature_name) andConditions.push({ feature_name: query.feature_name as any });
    if (query.usage_unit) andConditions.push({ usage_unit: query.usage_unit as any });
    if (query.status) andConditions.push({ status: query.status as any });

    if (query.search) {
      const featureMatches = matchEnumValues(FeatureName, query.search);
      const unitMatches = matchEnumValues(UsageUnit, query.search);
      if (featureMatches.length === 0 && unitMatches.length === 0) {
        // No enum value matches the search term at all -> force an empty page.
        andConditions.push({ usage_config_id: '__no_match__' });
      } else {
        andConditions.push({
          OR: [
            ...(featureMatches.length ? [{ feature_name: { in: featureMatches as any[] } }] : []),
            ...(unitMatches.length ? [{ usage_unit: { in: unitMatches as any[] } }] : []),
          ],
        });
      }
    }

    const where: Prisma.MasterUsageConfigWhereInput = andConditions.length > 0 ? { AND: andConditions } : {};

    const allowedSortFields = ['created_at', 'updated_at', 'token_per_unit', 'feature_name'];
    const sortBy = allowedSortFields.includes(query.sortBy || '') ? query.sortBy! : 'created_at';
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const [total, items] = await this.prisma.$transaction([
      this.prisma.masterUsageConfig.count({ where }),
      this.prisma.masterUsageConfig.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
    ]);

    return {
      data: items.map((c) => plainToInstance(MasterUsageConfigResponseDto, c, { excludeExtraneousValues: true })),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) || 1 },
    };
  }

  async findOne(id: string): Promise<MasterUsageConfigResponseDto> {
    const config = await this.prisma.masterUsageConfig.findUnique({ where: { usage_config_id: id } });
    if (!config) {
      throw new NotFoundException('Usage config not found');
    }
    return plainToInstance(MasterUsageConfigResponseDto, config, { excludeExtraneousValues: true });
  }

  async update(id: string, dto: UpdateMasterUsageConfigDto): Promise<MasterUsageConfigResponseDto> {
    const config = await this.prisma.masterUsageConfig.findUnique({ where: { usage_config_id: id } });
    if (!config) {
      throw new NotFoundException('Usage config not found');
    }

    const nextFeature = dto.feature_name ?? config.feature_name;
    const nextUnit = dto.usage_unit ?? config.usage_unit;
    if (dto.feature_name || dto.usage_unit) {
      const clash = await this.prisma.masterUsageConfig.findFirst({
        where: {
          usage_config_id: { not: id },
          feature_name: nextFeature as any,
          usage_unit: nextUnit as any,
        },
      });
      if (clash) {
        throw new ConflictException('A usage config for this feature_name and usage_unit already exists');
      }
    }

    const updated = await this.prisma.masterUsageConfig.update({
      where: { usage_config_id: id },
      data: {
        feature_name: dto.feature_name as any,
        usage_unit: dto.usage_unit as any,
        token_per_unit: dto.token_per_unit,
        status: dto.status as any,
      },
    });

    return plainToInstance(MasterUsageConfigResponseDto, updated, { excludeExtraneousValues: true });
  }

  async remove(id: string): Promise<void> {
    const config = await this.prisma.masterUsageConfig.findUnique({ where: { usage_config_id: id } });
    if (!config) {
      throw new NotFoundException('Usage config not found');
    }
    await this.prisma.masterUsageConfig.delete({ where: { usage_config_id: id } });
  }
}
