import { ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { plainToInstance } from 'class-transformer';
import { PrismaService } from '../prisma/prisma.service';
import { AdminLoginDto } from './dto/admin-login.dto';
import { UserLoginDto } from './dto/user-login.dto';
import { LoginResponseDto } from './dto/login-response.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { ActorType } from '../common/enums';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { CurrentActorPayload } from './strategies/jwt.strategy';
import { AdminResponseDto } from '../admin/dto/admin-response.dto';
import { UserResponseDto } from '../user/dto/user-response.dto';

// Account-lockout policy for failed login attempts (admin + user).
const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOCK_DURATION_MINUTES = 15;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async loginAdmin(dto: AdminLoginDto): Promise<LoginResponseDto> {
    const admin = await this.prisma.admin.findUnique({ where: { email: dto.email } });

    if (!admin) {
      throw new UnauthorizedException('Invalid credentials');
    }

    this.assertNotLocked(admin.locked_until);

    const passwordMatches = await bcrypt.compare(dto.password, admin.password);
    if (!passwordMatches) {
      await this.registerFailedAttempt('admin', admin.admin_id, admin.failed_login_attempts);
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!admin.is_active) {
      throw new ForbiddenException('Admin account is not active');
    }
    if (!admin.is_verified) {
      throw new ForbiddenException('Admin account is not verified');
    }

    const payload: JwtPayload = {
      sub: admin.admin_id,
      role: ActorType.ADMIN,
      email: admin.email,
      admin_id: admin.admin_id,
      admin_id_with_prefix: admin.admin_id_with_prefix,
      adminRole: admin.role,
    };

    const response = this.buildLoginResponse(payload);
    const hashedRefreshToken = await bcrypt.hash(response.refresh_token, 10);

    await this.prisma.$transaction([
      this.prisma.admin.update({
        where: { admin_id: admin.admin_id },
        data: {
          last_login: new Date(),
          failed_login_attempts: 0,
          locked_until: null,
          refresh_token: hashedRefreshToken,
        },
      }),
      this.prisma.loggedInAdmin.create({
        data: {
          admin_id: admin.admin_id,
          device_id: dto.device_id,
        },
      }),
    ]);

    return response;
  }

  async loginUser(dto: UserLoginDto): Promise<LoginResponseDto> {
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [{ user_name: dto.identifier }, { mobile_number: dto.identifier }],
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    this.assertNotLocked(user.locked_until);

    const passwordMatches = await bcrypt.compare(dto.password, user.password);
    if (!passwordMatches) {
      await this.registerFailedAttempt('user', user.user_id, user.failed_login_attempts);
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.is_deleted) {
      throw new ForbiddenException('This account has been deleted');
    }
    if (user.is_blocked) {
      throw new ForbiddenException(
        user.block_reason ? `Account blocked: ${user.block_reason}` : 'Account is blocked',
      );
    }
    if (!user.is_mobile_verified) {
      throw new ForbiddenException('Please verify your mobile number before logging in');
    }
    if (!user.is_verified || !user.is_active) {
      throw new ForbiddenException('Your account is pending admin verification');
    }

    const payload: JwtPayload = {
      sub: user.user_id,
      role: ActorType.USER,
      user_id: user.user_id,
      user_id_with_prefix: user.user_id_with_prefix,
      gender: user.gender,
      mobile_number: user.mobile_number,
    };

    const response = this.buildLoginResponse(payload);
    const hashedRefreshToken = await bcrypt.hash(response.refresh_token, 10);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { user_id: user.user_id },
        data: {
          last_login: new Date(),
          last_seen: new Date(),
          failed_login_attempts: 0,
          locked_until: null,
          refresh_token: hashedRefreshToken,
        },
      }),
      this.prisma.loggedInUser.create({
        data: {
          user_id: user.user_id,
          device_id: dto.device_id,
        },
      }),
    ]);

    return response;
  }

  /**
   * Exchanges a valid, non-revoked admin refresh token for a new access/refresh pair
   * (rotation — the old refresh token is invalidated as soon as a new one is issued).
   */
  async refreshAdminToken(dto: RefreshTokenDto): Promise<LoginResponseDto> {
    const decoded = await this.verifyRefreshToken(dto.refresh_token);
    if (decoded.role !== ActorType.ADMIN) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const admin = await this.prisma.admin.findUnique({ where: { admin_id: decoded.sub } });
    if (!admin || !admin.refresh_token) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const matches = await bcrypt.compare(dto.refresh_token, admin.refresh_token);
    if (!matches) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
    if (!admin.is_active || !admin.is_verified) {
      throw new ForbiddenException('Admin account is inactive or not verified');
    }

    const payload: JwtPayload = {
      sub: admin.admin_id,
      role: ActorType.ADMIN,
      email: admin.email,
      admin_id: admin.admin_id,
      admin_id_with_prefix: admin.admin_id_with_prefix,
      adminRole: admin.role,
    };

    const response = this.buildLoginResponse(payload);
    const hashedRefreshToken = await bcrypt.hash(response.refresh_token, 10);

    await this.prisma.admin.update({
      where: { admin_id: admin.admin_id },
      data: { refresh_token: hashedRefreshToken },
    });

    return response;
  }

  /** Revokes the admin's stored refresh token so it can no longer be used to mint new access tokens. */
  async logoutAdmin(adminId: string): Promise<void> {
    await this.prisma.admin.update({
      where: { admin_id: adminId },
      data: { refresh_token: null },
    });
  }

  /**
   * Returns the authenticated actor's own profile, resolved from the DB (not just the
   * token claims) so it always reflects the latest state. Works for both admin and user
   * tokens — the caller doesn't need to know which one it is.
   */
  async getProfile(actor: CurrentActorPayload): Promise<AdminResponseDto | UserResponseDto> {
    if (actor.role === ActorType.ADMIN) {
      const admin = await this.prisma.admin.findUnique({ where: { admin_id: actor.id } });
      if (!admin) throw new NotFoundException('Admin not found');
      return plainToInstance(AdminResponseDto, admin, { excludeExtraneousValues: true });
    }

    const user = await this.prisma.user.findUnique({ where: { user_id: actor.id } });
    if (!user) throw new NotFoundException('User not found');
    return plainToInstance(UserResponseDto, user, { excludeExtraneousValues: true });
  }

  private assertNotLocked(lockedUntil: Date | null): void {
    if (lockedUntil && lockedUntil.getTime() > Date.now()) {
      const minutesLeft = Math.ceil((lockedUntil.getTime() - Date.now()) / 60000);
      throw new ForbiddenException(
        `Account temporarily locked due to too many failed login attempts. Try again in ${minutesLeft} minute(s).`,
      );
    }
  }

  private async registerFailedAttempt(
    actor: 'admin' | 'user',
    id: string,
    currentAttempts: number,
  ): Promise<void> {
    const attempts = currentAttempts + 1;
    const data: { failed_login_attempts: number; locked_until?: Date } = {
      failed_login_attempts: attempts,
    };
    if (attempts >= MAX_FAILED_LOGIN_ATTEMPTS) {
      data.locked_until = new Date(Date.now() + LOCK_DURATION_MINUTES * 60 * 1000);
      data.failed_login_attempts = 0;
    }

    if (actor === 'admin') {
      await this.prisma.admin.update({ where: { admin_id: id }, data });
    } else {
      await this.prisma.user.update({ where: { user_id: id }, data });
    }
  }

  private async verifyRefreshToken(token: string): Promise<JwtPayload> {
    try {
      return await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: this.getRefreshSecret(),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  private buildLoginResponse(payload: JwtPayload): LoginResponseDto {
    const expiresIn = this.config.get<string>('JWT_EXPIRES_IN') || '1d';
    const refreshExpiresIn = this.config.get<string>('REFRESH_TOKEN_EXPIRES_IN') || '30d';

    const access_token = this.jwtService.sign(payload, { expiresIn });
    const refresh_token = this.jwtService.sign(payload, {
      secret: this.getRefreshSecret(),
      expiresIn: refreshExpiresIn,
    });

    return {
      access_token,
      refresh_token,
      token_type: 'Bearer',
      expires_in: expiresIn,
      role: payload.role,
      id: payload.sub,
      idWithPrefix:
        payload.role === ActorType.ADMIN ? payload.admin_id_with_prefix! : payload.user_id_with_prefix!,
    };
  }

  /** Falls back to a derived secret so refresh tokens work without requiring a new env var immediately. */
  private getRefreshSecret(): string {
    return this.config.get<string>('REFRESH_TOKEN_SECRET') || `${this.config.get<string>('JWT_SECRET')}_refresh`;
  }
}
