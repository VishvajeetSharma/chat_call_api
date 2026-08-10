import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { plainToInstance } from 'class-transformer';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UserResponseDto } from './dto/user-response.dto';
import { AdminUserResponseDto } from './dto/admin-user-response.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { ExistenceCheckResponseDto } from './dto/existence-check-response.dto';
import { UpdateOwnProfileDto } from './dto/update-own-profile.dto';
import { UpdateUserByAdminDto } from './dto/update-user-by-admin.dto';
import { BlockUserByAdminDto } from './dto/block-user-by-admin.dto';
import { generatePrefixCode, genderToPrefixLetter } from '../common/utils/id-prefix.util';
import { ActorType } from '../common/enums';
import { CurrentActorPayload } from '../auth/strategies/jwt.strategy';

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateUserDto, profilePictureUrl?: string): Promise<UserResponseDto> {
    // user_name uniqueness check (friendly message instead of raw DB constraint error)
    const existingUserName = await this.prisma.user.findUnique({ where: { user_name: dto.user_name } });
    if (existingUserName) {
      throw new ConflictException('user_name already exists');
    }

    // mobile_number check:
    // - if a user with this mobile_number exists and is_deleted = true -> explicit business rule error
    // - if a user with this mobile_number exists and is not deleted -> standard uniqueness error
    const existingMobile = await this.prisma.user.findUnique({ where: { mobile_number: dto.mobile_number } });
    if (existingMobile) {
      if (existingMobile.is_deleted) {
        throw new ConflictException('mobile_number already exists and belongs to a deleted account');
      }
      throw new ConflictException('mobile_number already exists');
    }

    const prefixLetter = genderToPrefixLetter(dto.gender as unknown as 'male' | 'female' | 'other');
    const genderCount = await this.prisma.user.count({ where: { gender: dto.gender as any } });
    const user_id_with_prefix = generatePrefixCode(prefixLetter, genderCount);

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.user.create({
      data: {
        user_id_with_prefix,
        user_name: dto.user_name,
        full_name: dto.full_name,
        mobile_number: dto.mobile_number,
        profile_picture: profilePictureUrl,
        gender: dto.gender as any,
        password: hashedPassword,
        last_seen: new Date(),
        // is_mobile_verified / is_verified / is_active all default to false (schema default);
        // they progress through: verify-mobile -> admin verify -> can log in.
      },
    });

    return plainToInstance(UserResponseDto, user, { excludeExtraneousValues: true });
  }

  /** Used by the frontend for live "is this username taken?" validation before submit. */
  async checkUsernameExists(userName: string): Promise<ExistenceCheckResponseDto> {
    const existing = await this.prisma.user.findUnique({ where: { user_name: userName } });
    return { exists: !!existing };
  }

  /**
   * Used by the frontend for live "is this mobile number taken?" validation before submit.
   * Mirrors the same is_deleted-aware business rule used at registration time, so the
   * message the user sees pre-submit matches what `POST /users` would actually do.
   */
  async checkMobileExists(mobileNumber: string): Promise<ExistenceCheckResponseDto> {
    const existing = await this.prisma.user.findUnique({ where: { mobile_number: mobileNumber } });
    if (!existing) {
      return { exists: false };
    }
    if (existing.is_deleted) {
      return { exists: true, reason: 'mobile_number already exists and belongs to a deleted account' };
    }
    return { exists: true, reason: 'mobile_number already exists' };
  }

  /**
   * Flips is_mobile_verified to true. The OTP itself is verified client-side (per product
   * requirements); this endpoint just records the outcome. See README for the production
   * hardening note on this.
   */
  async verifyMobile(mobileNumber: string): Promise<UserResponseDto> {
    const user = await this.prisma.user.findUnique({ where: { mobile_number: mobileNumber } });
    if (!user) {
      throw new NotFoundException('No user found with this mobile_number');
    }
    if (user.is_mobile_verified) {
      return plainToInstance(UserResponseDto, user, { excludeExtraneousValues: true });
    }

    const updated = await this.prisma.user.update({
      where: { mobile_number: mobileNumber },
      data: { is_mobile_verified: true },
    });

    return plainToInstance(UserResponseDto, updated, { excludeExtraneousValues: true });
  }

  /**
   * Admin-only action: approves a user so they can log in. Sets both is_verified and
   * is_active, since a user that is "verified but inactive" (or vice versa) can't log in
   * anyway under the current login rules — this endpoint is the single "approve" action.
   */
  async verifyByAdmin(userId: string): Promise<UserResponseDto> {
    const user = await this.prisma.user.findUnique({ where: { user_id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const updated = await this.prisma.user.update({
      where: { user_id: userId },
      data: { is_verified: true, is_active: true },
    });

    return plainToInstance(UserResponseDto, updated, { excludeExtraneousValues: true });
  }

  /**
   * List users. Visibility and filtering depend on the requesting actor:
   *
   * - admin: sees everyone (including self-excluded rules don't apply to admins).
   *   is_verified / is_active / is_deleted / is_blocked are optional, admin-supplied
   *   filters (moderation use case — e.g. list only blocked or only deleted).
   *
   * - user: never sees their own gender bucket —
   *     M- prefix (or gender=male)   -> sees female + other
   *     F- prefix (or gender=female) -> sees male + other
   *     O- prefix (or gender=other)  -> sees female + male
   *   and ALWAYS only sees users that are is_verified=true, is_active=true, is_deleted=false,
   *   is_blocked=false — this is enforced server-side and is not affected by any
   *   is_verified/is_active/is_deleted/is_blocked query params the caller sends.
   *   Also excludes the caller themselves, anyone the caller has blocked, and anyone
   *   who has blocked the caller (both checked against active Block rows only).
   */
  async findAll(actor: CurrentActorPayload, query: ListUsersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const andConditions: Prisma.UserWhereInput[] = [];

    if (actor.role === ActorType.ADMIN) {
      if (query.is_active !== undefined) andConditions.push({ is_active: query.is_active });
      if (query.is_verified !== undefined) andConditions.push({ is_verified: query.is_verified });
      if (query.is_blocked !== undefined) andConditions.push({ is_blocked: query.is_blocked });
      if (query.is_deleted !== undefined) andConditions.push({ is_deleted: query.is_deleted });
    } else if (actor.role === ActorType.USER) {
      const prefix = actor.idWithPrefix?.toUpperCase();
      const effectiveGender = prefix?.startsWith('M-')
        ? 'male'
        : prefix?.startsWith('F-')
          ? 'female'
          : prefix?.startsWith('O-')
            ? 'other'
            : actor.gender; // fallback if the prefix itself is ever missing/unrecognized

      if (effectiveGender === 'male') {
        andConditions.push({ gender: { in: ['female', 'other'] } as any });
      } else if (effectiveGender === 'female') {
        andConditions.push({ gender: { in: ['male', 'other'] } as any });
      } else if (effectiveGender === 'other') {
        andConditions.push({ gender: { in: ['female', 'male'] } as any });
      } else {
        throw new BadRequestException('Unable to determine visibility rules for this user');
      }

      // Mandatory for regular users, regardless of any query params supplied:
      andConditions.push({ is_verified: true, is_active: true, is_deleted: false, is_blocked: false });

      // Never show the caller themselves.
      andConditions.push({ user_id: { not: actor.id } });

      // Exclude anyone the caller has actively blocked, and anyone who has actively blocked the caller.
      andConditions.push({ blocksReceived: { none: { blocked_by_user_id: actor.id, is_active: true } } });
      andConditions.push({ blocksMade: { none: { blocked_user_id: actor.id, is_active: true } } });
    } else {
      throw new BadRequestException('Invalid role: must be admin or user');
    }

    if (query.search) {
      andConditions.push({
        OR: [
          { user_name: { contains: query.search, mode: 'insensitive' } },
          { full_name: { contains: query.search, mode: 'insensitive' } },
          { mobile_number: { contains: query.search, mode: 'insensitive' } },
          { user_id_with_prefix: { contains: query.search, mode: 'insensitive' } },
        ],
      });
    }

    // Optional gender query filter applies on top of the visibility rule above for both roles.
    if (query.gender) andConditions.push({ gender: query.gender as any });

    const where: Prisma.UserWhereInput = andConditions.length > 0 ? { AND: andConditions } : {};

    const allowedSortFields = ['created_at', 'updated_at', 'full_name', 'user_name', 'last_seen', 'last_login'];
    const sortBy = allowedSortFields.includes(query.sortBy || '') ? query.sortBy! : 'created_at';
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const [total, users] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
    ]);

    return {
      data: users.map((u) => plainToInstance(UserResponseDto, u, { excludeExtraneousValues: true })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /** Admin: full details for any single user, including moderation fields (is_deleted, blocked_at, etc). */
  async findOneForAdmin(userId: string): Promise<AdminUserResponseDto> {
    const user = await this.prisma.user.findUnique({ where: { user_id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return plainToInstance(AdminUserResponseDto, user, { excludeExtraneousValues: true });
  }

  /** Admin: edit another user's profile fields / approval flags. */
  async updateByAdmin(
    userId: string,
    dto: UpdateUserByAdminDto,
    profilePictureUrl?: string,
  ): Promise<AdminUserResponseDto> {
    const user = await this.prisma.user.findUnique({ where: { user_id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const updated = await this.prisma.user.update({
      where: { user_id: userId },
      data: {
        full_name: dto.full_name,
        bio: dto.bio,
        gender: dto.gender as any,
        is_verified: dto.is_verified,
        is_active: dto.is_active,
        profile_picture: profilePictureUrl ?? undefined,
      },
    });

    return plainToInstance(AdminUserResponseDto, updated, { excludeExtraneousValues: true });
  }

  /** Admin: blocks a user platform-wide (distinct from one user blocking another via the Block module). */
  async blockByAdmin(userId: string, dto: BlockUserByAdminDto): Promise<AdminUserResponseDto> {
    const user = await this.prisma.user.findUnique({ where: { user_id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (user.is_blocked) {
      throw new ConflictException('User is already blocked');
    }

    const updated = await this.prisma.user.update({
      where: { user_id: userId },
      data: { is_blocked: true, block_reason: dto.reason, blocked_at: new Date() },
    });

    return plainToInstance(AdminUserResponseDto, updated, { excludeExtraneousValues: true });
  }

  async unblockByAdmin(userId: string): Promise<AdminUserResponseDto> {
    const user = await this.prisma.user.findUnique({ where: { user_id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (!user.is_blocked) {
      throw new ConflictException('User is not blocked');
    }

    const updated = await this.prisma.user.update({
      where: { user_id: userId },
      data: { is_blocked: false, block_reason: null },
    });

    return plainToInstance(AdminUserResponseDto, updated, { excludeExtraneousValues: true });
  }

  /** Admin: soft-delete. Also revokes the refresh token so any existing session is invalidated. */
  async deleteByAdmin(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { user_id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (user.is_deleted) {
      throw new ConflictException('User is already deleted');
    }

    await this.prisma.user.update({
      where: { user_id: userId },
      data: { is_deleted: true, deleted_at: new Date(), refresh_token: null },
    });
  }

  async restoreByAdmin(userId: string): Promise<AdminUserResponseDto> {
    const user = await this.prisma.user.findUnique({ where: { user_id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (!user.is_deleted) {
      throw new ConflictException('User is not deleted');
    }

    const updated = await this.prisma.user.update({
      where: { user_id: userId },
      data: { is_deleted: false, deleted_at: null, restored_at: new Date() },
    });

    return plainToInstance(AdminUserResponseDto, updated, { excludeExtraneousValues: true });
  }

  /** User: update their own profile. Identity fields (user_name, mobile_number) are not editable here. */
  async updateOwnProfile(
    actor: CurrentActorPayload,
    dto: UpdateOwnProfileDto,
    profilePictureUrl?: string,
  ): Promise<UserResponseDto> {
    const updated = await this.prisma.user.update({
      where: { user_id: actor.id },
      data: {
        full_name: dto.full_name,
        bio: dto.bio,
        profile_picture: profilePictureUrl ?? undefined,
      },
    });

    return plainToInstance(UserResponseDto, updated, { excludeExtraneousValues: true });
  }
}
