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
import { ActorType, AccountStatus, UserStatus, LoginWith, LoginDevice } from '../common/enums';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { CurrentActorPayload } from './strategies/jwt.strategy';
import { AdminResponseDto } from '../admin/dto/admin-response.dto';
import { UserResponseDto } from '../user/dto/user-response.dto';
import { parseId } from '../common/utils/parse-id.util';
import type { StringValue } from 'ms';

// Failed-login policy for admins: temporary, auto-expiring lock via locked_until.
const ADMIN_MAX_FAILED_ATTEMPTS = 5;
const ADMIN_LOCK_DURATION_MINUTES = 15;

// Failed-login policy for users: user_login has no locked_until column in the schema, so
// this is a hard lock (status -> 'locked') that requires an admin to reset it.
const USER_MAX_FAILED_ATTEMPTS = 5;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async loginAdmin(dto: AdminLoginDto, loginIp?: string): Promise<LoginResponseDto> {
    const admin = await this.prisma.admin.findFirst({
      where: { OR: [{ email: dto.identifier }, { mobile: dto.identifier }] },
    });
    if (!admin) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (admin.locked_until && admin.locked_until.getTime() > Date.now()) {
      const minutesLeft = Math.ceil((admin.locked_until.getTime() - Date.now()) / 60000);
      throw new ForbiddenException(
        `Account temporarily locked due to too many failed login attempts. Try again in ${minutesLeft} minute(s).`,
      );
    }

    const passwordMatches = await bcrypt.compare(dto.password, admin.password);
    if (!passwordMatches) {
      const attempts = admin.failed_login_attempts + 1;
      const locked = attempts >= ADMIN_MAX_FAILED_ATTEMPTS;
      await this.prisma.admin.update({
        where: { id: admin.id },
        data: {
          failed_login_attempts: locked ? 0 : attempts,
          locked_until: locked ? new Date(Date.now() + ADMIN_LOCK_DURATION_MINUTES * 60 * 1000) : undefined,
        },
      });
      throw new UnauthorizedException('Invalid credentials');
    }

    if (admin.status !== AccountStatus.ACTIVE) {
      throw new ForbiddenException(`Admin account is ${admin.status}`);
    }

    const payload: JwtPayload = { sub: admin.id.toString(), role: ActorType.ADMIN };
    const response = this.buildLoginResponse(payload, undefined);
    const hashedRefreshToken = await bcrypt.hash(response.refresh_token, 10);

    await this.prisma.admin.update({
      where: { id: admin.id },
      data: {
        last_login_at: new Date(),
        last_login_ip: loginIp,
        last_login_device: dto.device_id,
        failed_login_attempts: 0,
        locked_until: null,
        refresh_token: hashedRefreshToken,
      },
    });

    return response;
  }

  async loginUserByMobile(mobile: string, loginIp?: string, loginDevice?: LoginDevice): Promise<LoginResponseDto> {
    const login = await this.prisma.userLogin.findUnique({
      where: { mobile },
      include: { user: true },
    });

    if (!login) {
      throw new NotFoundException('User not registered, sign up first');
    }

    if (login.status === AccountStatus.LOCKED) {
      throw new ForbiddenException(
        'Account locked due to too many failed login attempts. Contact support to unlock it.',
      );
    }

    if (login.status !== AccountStatus.ACTIVE) {
      throw new ForbiddenException(`Account is ${login.status}`);
    }
    if (!login.is_mobile_verified) {
      throw new ForbiddenException('Please verify your mobile number before logging in');
    }
    if (login.user.status === UserStatus.DELETED) {
      throw new ForbiddenException('This account has been deleted');
    }
    if (login.user.status === UserStatus.BLOCKED) {
      throw new ForbiddenException('This account has been blocked');
    }
    if (login.user.status !== UserStatus.VERIFIED) {
      throw new ForbiddenException('Your account is pending admin verification');
    }

    const payload: JwtPayload = { sub: login.user.id.toString(), role: ActorType.USER };
    const response = this.buildLoginResponse(payload, login.user.id_with_prefix);
    const hashedRefreshToken = await bcrypt.hash(response.refresh_token, 10);

    await this.prisma.$transaction([
      this.prisma.userLogin.update({
        where: { id: login.id },
        data: {
          failed_login_attempts: 0,
          refresh_token: hashedRefreshToken,
          login_with: LoginWith.OTP as any,
          login_device_ip: loginIp,
          login_with_device: loginDevice as any,
        },
      }),
      this.prisma.userActivity.upsert({
        where: { user_id: login.user.id },
        create: { user_id: login.user.id, is_online: true, last_login_at: new Date(), last_active_at: new Date() },
        update: { is_online: true, last_login_at: new Date(), last_seen_at: new Date(), last_active_at: new Date() },
      }),
    ]);

    return response;
  }

  async loginUser(dto: UserLoginDto): Promise<LoginResponseDto> {
    const login = await this.prisma.userLogin.findFirst({
      where: { OR: [{ mobile: dto.identifier }, { user: { username: dto.identifier } }] },
      include: { user: true },
    });

    if (!login) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (login.status === AccountStatus.LOCKED) {
      throw new ForbiddenException(
        'Account locked due to too many failed login attempts. Contact support to unlock it.',
      );
    }

    const passwordMatches = await bcrypt.compare(dto.password, login.password);
    if (!passwordMatches) {
      const attempts = login.failed_login_attempts + 1;
      const locked = attempts >= USER_MAX_FAILED_ATTEMPTS;
      await this.prisma.userLogin.update({
        where: { id: login.id },
        data: {
          failed_login_attempts: attempts,
          status: locked ? AccountStatus.LOCKED : undefined,
        },
      });
      throw new UnauthorizedException('Invalid credentials');
    }

    if (login.status !== AccountStatus.ACTIVE) {
      throw new ForbiddenException(`Account is ${login.status}`);
    }
    if (!login.is_mobile_verified) {
      throw new ForbiddenException('Please verify your mobile number before logging in');
    }
    if (login.user.status === UserStatus.DELETED) {
      throw new ForbiddenException('This account has been deleted');
    }
    if (login.user.status === UserStatus.BLOCKED) {
      throw new ForbiddenException('This account has been blocked');
    }
    if (login.user.status !== UserStatus.VERIFIED) {
      throw new ForbiddenException('Your account is pending admin verification');
    }

    const payload: JwtPayload = { sub: login.user.id.toString(), role: ActorType.USER };
    const response = this.buildLoginResponse(payload, login.user.id_with_prefix);
    const hashedRefreshToken = await bcrypt.hash(response.refresh_token, 10);

    await this.prisma.$transaction([
      this.prisma.userLogin.update({
        where: { id: login.id },
        data: {
          failed_login_attempts: 0,
          refresh_token: hashedRefreshToken,
          login_with: LoginWith.PASSWORD as any,
          login_device_ip: dto.login_device_ip,
          login_with_device: dto.login_with_device as any,
        },
      }),
      this.prisma.userActivity.upsert({
        where: { user_id: login.user.id },
        create: { user_id: login.user.id, is_online: true, last_login_at: new Date(), last_active_at: new Date() },
        update: { is_online: true, last_login_at: new Date(), last_seen_at: new Date(), last_active_at: new Date() },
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

    const admin = await this.prisma.admin.findUnique({ where: { id: parseId(decoded.sub) } });
    if (!admin || !admin.refresh_token) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const matches = await bcrypt.compare(dto.refresh_token, admin.refresh_token);
    if (!matches) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
    if (admin.status !== AccountStatus.ACTIVE) {
      throw new ForbiddenException(`Admin account is ${admin.status}`);
    }

    const payload: JwtPayload = { sub: admin.id.toString(), role: ActorType.ADMIN };
    const response = this.buildLoginResponse(payload, undefined);
    const hashedRefreshToken = await bcrypt.hash(response.refresh_token, 10);

    await this.prisma.admin.update({
      where: { id: admin.id },
      data: { refresh_token: hashedRefreshToken },
    });

    return response;
  }

  /** Revokes the admin's stored refresh token so it can no longer be used to mint new access tokens. */
  async logoutAdmin(adminId: string): Promise<void> {
    await this.prisma.admin.update({
      where: { id: parseId(adminId) },
      data: { refresh_token: null },
    });
  }

  /** Revokes the user's refresh token and records logout time in user_activity. */
  async logoutUser(userId: string): Promise<void> {
    const id = parseId(userId);
    await this.prisma.$transaction([
      this.prisma.userLogin.updateMany({
        where: { user_id: id },
        data: { refresh_token: null },
      }),
      this.prisma.userActivity.upsert({
        where: { user_id: id },
        create: { user_id: id, is_online: false, last_logout_at: new Date(), last_active_at: new Date() },
        update: { is_online: false, last_logout_at: new Date(), last_active_at: new Date() },
      }),
    ]);
  }

  /**
   * Returns the authenticated actor's own profile, resolved from the DB (not just the
   * token claims) so it always reflects the latest state. Works for both admin and user
   * tokens — the caller doesn't need to know which one it is.
   */
  async getProfile(actor: CurrentActorPayload): Promise<AdminResponseDto | UserResponseDto> {
    if (actor.role === ActorType.ADMIN) {
      const admin = await this.prisma.admin.findUnique({ where: { id: parseId(actor.id) } });
      if (!admin) throw new NotFoundException('Admin not found');
      return plainToInstance(AdminResponseDto, admin, { excludeExtraneousValues: true });
    }

    const user = await this.prisma.user.findUnique({ where: { id: parseId(actor.id) } });
    if (!user) throw new NotFoundException('User not found');
    return plainToInstance(UserResponseDto, user, { excludeExtraneousValues: true });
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

  private buildLoginResponse(payload: JwtPayload, idWithPrefix: string | undefined): LoginResponseDto {
    const expiresIn = (this.config.get<string>('JWT_EXPIRES_IN') || '1d') as StringValue;
    const refreshExpiresIn = (this.config.get<string>('REFRESH_TOKEN_EXPIRES_IN') || '30d') as StringValue;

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
      idWithPrefix,
    };
  }

  /** Falls back to a derived secret so refresh tokens work without requiring a new env var immediately. */
  private getRefreshSecret(): string {
    return this.config.get<string>('REFRESH_TOKEN_SECRET') || `${this.config.get<string>('JWT_SECRET')}_refresh`;
  }
}
