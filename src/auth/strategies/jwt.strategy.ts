import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { JwtPayload } from '../interfaces/jwt-payload.interface';
import { PrismaService } from '../../prisma/prisma.service';
import { ActorType, AccountStatus, UserStatus } from '../../common/enums';
import { parseId } from '../../common/utils/parse-id.util';

/**
 * Shape attached to `req.user` for every authenticated request (both admin and user tokens).
 * Controllers/services read from this instead of re-decoding the raw JWT. `id`/`idWithPrefix`
 * are exposed as strings (BigInt-safe) even though the DB column is BIGINT.
 */
export interface CurrentActorPayload {
  id: string; // admin.id or user.id, stringified
  idWithPrefix?: string; // users only — admin has no id_with_prefix in the schema
  role: ActorType; // 'admin' | 'user'
  email?: string; // admin only
  gender?: string; // user only
  username?: string; // user only
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<CurrentActorPayload> {
    const id = parseId(payload.sub, 'token subject');

    // Re-check the actor still exists & is not blocked/deleted/locked on every request, so
    // revoking access (via any admin action) takes effect immediately without needing a
    // token blacklist.
    if (payload.role === ActorType.ADMIN) {
      const admin = await this.prisma.admin.findUnique({ where: { id } });
      if (!admin) {
        throw new UnauthorizedException('Admin not found');
      }
      if (admin.status !== AccountStatus.ACTIVE) {
        throw new UnauthorizedException('Admin account is not active');
      }
      if (admin.locked_until && admin.locked_until.getTime() > Date.now()) {
        throw new UnauthorizedException('Admin account is temporarily locked');
      }

      return {
        id: admin.id.toString(),
        role: ActorType.ADMIN,
        email: admin.email,
      };
    }

    const user = await this.prisma.user.findUnique({ where: { id }, include: { login: true } });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    if (user.status === UserStatus.DELETED) {
      throw new UnauthorizedException('This account has been deleted');
    }
    if (user.status === UserStatus.BLOCKED) {
      throw new UnauthorizedException('This account has been blocked');
    }
    if (user.status !== UserStatus.VERIFIED) {
      throw new UnauthorizedException('This account is pending verification');
    }
    if (!user.login || user.login.status !== AccountStatus.ACTIVE) {
      throw new UnauthorizedException('This account is locked or inactive — contact support');
    }

    return {
      id: user.id.toString(),
      idWithPrefix: user.id_with_prefix,
      role: ActorType.USER,
      gender: user.gender,
      username: user.username,
    };
  }
}
