import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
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
import { buildPrefixCode, genderToPrefixLetter } from '../common/utils/id-prefix.util';
import { parseId } from '../common/utils/parse-id.util';
import { ActorType, Gender, UserStatus, DeletedBy, AccountStatus } from '../common/enums';
import { CurrentActorPayload } from '../auth/strategies/jwt.strategy';

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Registers a user + their login credentials + an initial activity row in one transaction.
   *
   * Per the spec's status column note ("Default: Male -> verified, Female -> pending_verification"):
   * male registrations start VERIFIED (no admin approval needed once mobile is verified);
   * female and other registrations start PENDING_VERIFICATION and need an admin to approve them
   * via PATCH /users/:id/verify. This is unusual (most systems verify everyone the same way) but
   * is exactly what the schema specifies, so it's implemented as written.
   */
  async create(dto: CreateUserDto, profilePictureUrl?: string): Promise<UserResponseDto> {
    const existingUsername = await this.prisma.user.findUnique({ where: { username: dto.username } });
    if (existingUsername) {
      throw new ConflictException('username already exists');
    }

    const existingLogin = await this.prisma.userLogin.findUnique({
      where: { mobile: dto.mobile },
      include: { user: true },
    });
    if (existingLogin) {
      if (existingLogin.user.status === UserStatus.DELETED) {
        throw new ConflictException('mobile already exists and belongs to a deleted account');
      }
      throw new ConflictException('mobile already exists');
    }

    const initialStatus = dto.gender === Gender.MALE ? UserStatus.VERIFIED : UserStatus.PENDING_VERIFICATION;
    const prefixLetter = genderToPrefixLetter(dto.gender as unknown as 'male' | 'female' | 'other');
    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const { user, login } = await this.prisma.$transaction(async (tx) => {
      // id_with_prefix depends on the DB-assigned id, which we don't have until after insert.
      // A random placeholder (instead of a fixed string like 'TEMP') avoids serializing
      // concurrent registrations against each other on the unique index.
      const created = await tx.user.create({
        data: {
          // Use a short random fragment so the temporary placeholder fits the
          // DB's VarChar(20) limit (e.g. 'PENDING-abcdef12'). This keeps the
          // placeholder unique enough to avoid serialization on the unique
          // index while staying within length constraints.
          id_with_prefix: `PENDING-${randomUUID().split('-')[0]}`,
          username: dto.username,
          full_name: dto.full_name,
          gender: dto.gender as any,
          profile_picture: profilePictureUrl,
          bio: dto.bio,
          status: initialStatus as any,
        },
      });

      const withPrefix = await tx.user.update({
        where: { id: created.id },
        data: { id_with_prefix: buildPrefixCode(prefixLetter, created.id) },
      });

      const login = await tx.userLogin.create({
        data: { user_id: created.id, mobile: dto.mobile, password: hashedPassword },
      });

      await tx.userActivity.create({ data: { user_id: created.id } });

      return { user: withPrefix, login };
    });

    return plainToInstance(UserResponseDto, this.flatten(user, login, undefined), { excludeExtraneousValues: true });
  }

  /** Used by the frontend for live "is this username taken?" validation before submit. */
  async checkUsernameExists(username: string): Promise<ExistenceCheckResponseDto> {
    const existing = await this.prisma.user.findUnique({ where: { username } });
    return { exists: !!existing };
  }

  /**
   * Used by the frontend for live "is this mobile taken?" validation before submit. Mirrors
   * the same deleted-account-aware business rule used at registration time.
   */
  async checkMobileExists(mobile: string): Promise<ExistenceCheckResponseDto> {
    const existing = await this.prisma.userLogin.findUnique({ where: { mobile }, include: { user: true } });
    if (!existing) {
      return { exists: false };
    }
    if (existing.user.status === UserStatus.DELETED) {
      return { exists: true, reason: 'mobile already exists and belongs to a deleted account' };
    }
    return { exists: true, reason: 'mobile already exists' };
  }

  /**
   * Flips is_mobile_verified to true. The OTP itself is verified client-side (per product
   * requirements); this endpoint just records the outcome.
   */
  async verifyMobile(mobile: string): Promise<UserResponseDto> {
    const login = await this.prisma.userLogin.findUnique({ where: { mobile }, include: { user: true } });
    if (!login) {
      throw new NotFoundException('No user found with this mobile number');
    }

    const updatedLogin = login.is_mobile_verified
      ? login
      : await this.prisma.userLogin.update({ where: { id: login.id }, data: { is_mobile_verified: true } });

    return plainToInstance(UserResponseDto, this.flatten(login.user, updatedLogin, undefined), {
      excludeExtraneousValues: true,
    });
  }

  /** Admin-only: approves a pending user so they can log in. */
  async verifyByAdmin(userId: string): Promise<UserResponseDto> {
    const id = parseId(userId);
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (user.status !== UserStatus.PENDING_VERIFICATION) {
      throw new ConflictException(`User is not pending verification (current status: ${user.status})`);
    }

    const updated = await this.prisma.user.update({ where: { id }, data: { status: UserStatus.VERIFIED as any } });
    return plainToInstance(UserResponseDto, this.flatten(updated, undefined, undefined), {
      excludeExtraneousValues: true,
    });
  }

  /**
   * List users. Visibility and filtering depend on the requesting actor:
   *
   * - admin: sees everyone, with an optional `status` filter (moderation use case).
   *
   * - user: never sees their own gender bucket (male sees female+other, etc.), and ALWAYS
   *   only sees users with status=verified — enforced server-side regardless of any `status`
   *   query param the caller sends. Also excludes the caller themselves, anyone the caller
   *   has blocked, and anyone who has blocked the caller (checked against active Blacklist
   *   rows only).
   */
  async findAll(actor: CurrentActorPayload, query: ListUsersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const andConditions: Prisma.UserWhereInput[] = [];

    if (actor.role === ActorType.ADMIN) {
      if (query.status) andConditions.push({ status: query.status as any });
    } else if (actor.role === ActorType.USER) {
      const actorId = parseId(actor.id);

      if (actor.gender === Gender.MALE) {
        andConditions.push({ gender: { in: [Gender.FEMALE, Gender.OTHER] } as any });
      } else if (actor.gender === Gender.FEMALE) {
        andConditions.push({ gender: { in: [Gender.MALE, Gender.OTHER] } as any });
      } else if (actor.gender === Gender.OTHER) {
        andConditions.push({ gender: { in: [Gender.FEMALE, Gender.MALE] } as any });
      } else {
        throw new BadRequestException('Unable to determine visibility rules for this user');
      }

      // Mandatory for regular users, regardless of any status query param supplied:
      andConditions.push({ status: UserStatus.VERIFIED as any });

      // Never show the caller themselves.
      andConditions.push({ id: { not: actorId } });

      // Exclude anyone the caller has actively blocked, and anyone who has actively blocked the caller.
      andConditions.push({ blocksReceived: { none: { blocked_by_user_id: actorId, is_active: true } } });
      andConditions.push({ blocksMade: { none: { blocked_user_id: actorId, is_active: true } } });
    } else {
      throw new BadRequestException('Invalid role: must be admin or user');
    }

    if (query.search) {
      andConditions.push({
        OR: [
          { username: { contains: query.search, mode: 'insensitive' } },
          { full_name: { contains: query.search, mode: 'insensitive' } },
          { id_with_prefix: { contains: query.search, mode: 'insensitive' } },
          { login: { mobile: { contains: query.search, mode: 'insensitive' } } },
        ],
      });
    }

    if (query.gender) andConditions.push({ gender: query.gender as any });

    const where: Prisma.UserWhereInput = andConditions.length > 0 ? { AND: andConditions } : {};

    const allowedSortFields = ['created_at', 'updated_at', 'full_name', 'username'];
    const sortBy = allowedSortFields.includes(query.sortBy || '') ? query.sortBy! : 'created_at';
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const [total, users] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        include: { login: true, activity: true },
        skip,
        take: limit,
      }),
    ]);

    return {
      data: users.map((u) =>
        plainToInstance(UserResponseDto, this.flatten(u, u.login, u.activity), { excludeExtraneousValues: true }),
      ),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) || 1 },
    };
  }

  /** Admin: full details for any single user, including moderation fields. */
  async findOneForAdmin(userId: string): Promise<AdminUserResponseDto> {
    const id = parseId(userId);
    const user = await this.prisma.user.findUnique({ where: { id }, include: { login: true, activity: true } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return plainToInstance(AdminUserResponseDto, this.flatten(user, user.login, user.activity), {
      excludeExtraneousValues: true,
    });
  }

  /** Admin: edit another user's profile fields (status transitions use their own dedicated endpoints). */
  async updateByAdmin(
    userId: string,
    dto: UpdateUserByAdminDto,
    profilePictureUrl?: string,
  ): Promise<AdminUserResponseDto> {
    const id = parseId(userId);
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        full_name: dto.full_name,
        bio: dto.bio,
        gender: dto.gender as any,
        profile_picture: profilePictureUrl ?? undefined,
      },
      include: { login: true, activity: true },
    });

    return plainToInstance(AdminUserResponseDto, this.flatten(updated, updated.login, updated.activity), {
      excludeExtraneousValues: true,
    });
  }

  /** Admin: blocks a user platform-wide (distinct from one user blocking another via the Block module). */
  async blockByAdmin(userId: string, dto: BlockUserByAdminDto): Promise<AdminUserResponseDto> {
    const id = parseId(userId);
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (user.status === UserStatus.BLOCKED) {
      throw new ConflictException('User is already blocked');
    }
    if (user.status === UserStatus.DELETED) {
      throw new ConflictException('Cannot block a deleted user');
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: { status: UserStatus.BLOCKED as any, blocked_at: new Date() },
    });

    return plainToInstance(AdminUserResponseDto, this.flatten(updated, undefined, undefined), {
      excludeExtraneousValues: true,
    });
  }

  /** Admin: unblocks a user, returning them to verified. */
  async unblockByAdmin(userId: string): Promise<AdminUserResponseDto> {
    const id = parseId(userId);
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (user.status !== UserStatus.BLOCKED) {
      throw new ConflictException('User is not blocked');
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: { status: UserStatus.VERIFIED as any, blocked_at: null },
    });

    return plainToInstance(AdminUserResponseDto, this.flatten(updated, undefined, undefined), {
      excludeExtraneousValues: true,
    });
  }

  /** User: soft-deletes their own account (status -> deleted, deleted_by -> self, refresh_token revoked). */
  async deleteSelf(actor: CurrentActorPayload): Promise<void> {
    const id = parseId(actor.id);
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    if (user.status === UserStatus.DELETED) throw new ConflictException('Account is already deleted');

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id },
        data: { status: UserStatus.DELETED as any, deleted_at: new Date(), deleted_by: DeletedBy.SELF as any },
      }),
      this.prisma.userLogin.updateMany({ where: { user_id: id }, data: { refresh_token: null, status: AccountStatus.INACTIVE as any } }),
    ]);
  }

  /** Admin: soft-delete. Also revokes the refresh token so any existing session is invalidated. */
  async deleteByAdmin(userId: string): Promise<void> {
    const id = parseId(userId);
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (user.status === UserStatus.DELETED) {
      throw new ConflictException('User is already deleted');
    }

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id },
        data: { status: UserStatus.DELETED as any, deleted_at: new Date(), deleted_by: DeletedBy.ADMIN as any },
      }),
      this.prisma.userLogin.updateMany({ where: { user_id: id }, data: { refresh_token: null } }),
    ]);
  }

  /**
   * Admin: restores a soft-deleted user. Returns them to PENDING_VERIFICATION rather than
   * their prior status, since the schema doesn't track what that prior status was — this
   * requires a fresh admin approval before the account is usable again.
   */
  async restoreByAdmin(userId: string): Promise<AdminUserResponseDto> {
    const id = parseId(userId);
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (user.status !== UserStatus.DELETED) {
      throw new ConflictException('User is not deleted');
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: { status: UserStatus.PENDING_VERIFICATION as any, deleted_at: null },
    });

    return plainToInstance(AdminUserResponseDto, this.flatten(updated, undefined, undefined), {
      excludeExtraneousValues: true,
    });
  }

  /** User: update their own profile. Identity fields (username, mobile) are not editable here. */
  async updateOwnProfile(
    actor: CurrentActorPayload,
    dto: UpdateOwnProfileDto,
    profilePictureUrl?: string,
  ): Promise<UserResponseDto> {
    const id = parseId(actor.id);
    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        full_name: dto.full_name,
        bio: dto.bio,
        profile_picture: profilePictureUrl ?? undefined,
      },
      include: { login: true, activity: true },
    });

    return plainToInstance(UserResponseDto, this.flatten(updated, updated.login, updated.activity), {
      excludeExtraneousValues: true,
    });
  }

  /** Merges the User row with its (optional) UserLogin/UserActivity rows into one plain response shape. */
  private flatten(user: any, login: any, activity: any) {
    return {
      ...user,
      mobile: login?.mobile,
      is_mobile_verified: login?.is_mobile_verified,
      failed_login_attempts: login?.failed_login_attempts,
      login_status: login?.status,
      login_with: login?.login_with,
      login_device_ip: login?.login_device_ip,
      login_with_device: login?.login_with_device,
      is_online: activity?.is_online,
      last_seen_at: activity?.last_seen_at,
      last_login_at: activity?.last_login_at,
    };
  }
}
