import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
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
    const existing = await this.prisma.masterTokenConfig.findFirst({
      where: { feature_name: dto.feature_name as any, usage_unit: dto.usage_unit as any },
    });
    if (existing) {
      throw new ConflictException('A usage config for this feature_name and usage_unit already exists');
    }

    const config = await this.prisma.masterTokenConfig.create({
      data: {
        feature_name: dto.feature_name as any,
        usage_unit: dto.usage_unit as any,
        token_per_unit: dto.token_per_unit,
        status: (dto.status ?? ConfigStatus.ACTIVE) as any,
      },
    });

    return plainToInstance(MasterTokenConfigResponseDto, config, { excludeExtraneousValues: true });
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
      data: items.map((c) => plainToInstance(MasterTokenConfigResponseDto, c, { excludeExtraneousValues: true })),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) || 1 },
    };
  }

  async findOne(id: string): Promise<MasterTokenConfigResponseDto> {
    const config = await this.prisma.masterTokenConfig.findUnique({ where: { id: parseId(id) } });
    if (!config) {
      throw new NotFoundException('Usage config not found');
    }
    return plainToInstance(MasterTokenConfigResponseDto, config, { excludeExtraneousValues: true });
  }

  async update(id: string, dto: UpdateMasterTokenConfigDto): Promise<MasterTokenConfigResponseDto> {
    const configId = parseId(id);
    const config = await this.prisma.masterTokenConfig.findUnique({ where: { id: configId } });
    if (!config) {
      throw new NotFoundException('Usage config not found');
    }

    const nextFeature = dto.feature_name ?? config.feature_name;
    const nextUnit = dto.usage_unit ?? config.usage_unit;
    if (dto.feature_name || dto.usage_unit) {
      const clash = await this.prisma.masterTokenConfig.findFirst({
        where: { id: { not: configId }, feature_name: nextFeature as any, usage_unit: nextUnit as any },
      });
      if (clash) {
        throw new ConflictException('A usage config for this feature_name and usage_unit already exists');
      }
    }

    const updated = await this.prisma.masterTokenConfig.update({
      where: { id: configId },
      data: {
        feature_name: dto.feature_name as any,
        usage_unit: dto.usage_unit as any,
        token_per_unit: dto.token_per_unit,
        status: dto.status as any,
      },
    });

    return plainToInstance(MasterTokenConfigResponseDto, updated, { excludeExtraneousValues: true });
  }

  async remove(id: string): Promise<void> {
    const configId = parseId(id);
    const config = await this.prisma.masterTokenConfig.findUnique({ where: { id: configId } });
    if (!config) {
      throw new NotFoundException('Usage config not found');
    }
    await this.prisma.masterTokenConfig.delete({ where: { id: configId } });
  }
}
