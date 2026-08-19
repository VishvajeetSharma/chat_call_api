import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { PrismaService } from '../prisma/prisma.service';
import { BlockUserDto } from './dto/block-user.dto';
import { BlockedUserResponseDto } from './dto/blocked-user-response.dto';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { parseId } from '../common/utils/parse-id.util';

@Injectable()
export class BlockService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Blocks another user. The (blocked_by_user_id, blocked_user_id) pair is unique in the
   * schema, so re-blocking after an unblock reactivates the existing row instead of
   * creating a duplicate.
   */
  async blockUser(actorId: string, dto: BlockUserDto): Promise<void> {
    const blockerId = parseId(actorId);
    const targetId = parseId(dto.blocked_user_id, 'blocked_user_id');

    if (targetId === blockerId) {
      throw new BadRequestException('You cannot block yourself');
    }

    const target = await this.prisma.user.findUnique({ where: { id: targetId } });
    if (!target) {
      throw new NotFoundException('User not found');
    }

    const existing = await this.prisma.blacklist.findUnique({
      where: {
        blocked_by_user_id_blocked_user_id: {
          blocked_by_user_id: blockerId,
          blocked_user_id: targetId,
        },
      },
    });

    if (existing?.is_active) {
      throw new ConflictException('User is already blocked');
    }

    if (existing) {
      await this.prisma.blacklist.update({
        where: { id: existing.id },
        data: { is_active: true, reason: dto.reason, blocked_at: new Date(), unblocked_at: null, unblocked_by_admin: false },
      });
      return;
    }

    await this.prisma.blacklist.create({
      data: {
        blocked_by_user_id: blockerId,
        blocked_user_id: targetId,
        reason: dto.reason,
      },
    });
  }

  async unblockUser(actorId: string, blockedUserId: string): Promise<void> {
    const blockerId = parseId(actorId);
    const targetId = parseId(blockedUserId, 'blockedUserId');

    const existing = await this.prisma.blacklist.findUnique({
      where: {
        blocked_by_user_id_blocked_user_id: {
          blocked_by_user_id: blockerId,
          blocked_user_id: targetId,
        },
      },
    });

    if (!existing || !existing.is_active) {
      throw new NotFoundException('You have not blocked this user');
    }

    await this.prisma.blacklist.update({
      where: { id: existing.id },
      data: { is_active: false, unblocked_at: new Date() },
    });
  }

  /** The caller's own active block list, most recently blocked first. */
  async myBlockedUsers(actorId: string, query: PaginationQueryDto) {
    const blockerId = parseId(actorId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where = { blocked_by_user_id: blockerId, is_active: true };

    const [total, blocks] = await this.prisma.$transaction([
      this.prisma.blacklist.count({ where }),
      this.prisma.blacklist.findMany({
        where,
        include: { blockedUser: true },
        orderBy: { blocked_at: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    return {
      data: blocks.map((b) => plainToInstance(BlockedUserResponseDto, b, { excludeExtraneousValues: true })),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) || 1 },
    };
  }
}
