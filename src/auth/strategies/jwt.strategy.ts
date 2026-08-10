import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { JwtPayload } from '../interfaces/jwt-payload.interface';
import { PrismaService } from '../../prisma/prisma.service';
import { ActorType } from '../../common/enums';

/**
 * Shape attached to `req.user` for every authenticated request (both admin and user tokens).
 * Controllers/services read from this instead of re-decoding the raw JWT.
 */
export interface CurrentActorPayload {
  id: string; // admin_id or user_id
  idWithPrefix: string;
  role: ActorType; // 'admin' | 'user'
  email?: string;
  adminRole?: string; // super_admin | admin, admin only
  gender?: string; // user only
  mobile_number?: string; // user only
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
      secretOrKey: config.get<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<CurrentActorPayload> {
    // Re-check the actor still exists & is not blocked/deleted/deactivated on every request,
    // so revoking access takes effect immediately without needing to blacklist tokens.
    if (payload.role === ActorType.ADMIN) {
      const admin = await this.prisma.admin.findUnique({ where: { admin_id: payload.sub } });
      if (!admin || !admin.is_active || !admin.is_verified) {
        throw new UnauthorizedException('Admin account is inactive or not verified');
      }
      return {
        id: admin.admin_id,
        idWithPrefix: admin.admin_id_with_prefix,
        role: ActorType.ADMIN,
        email: admin.email,
        adminRole: admin.role,
      };
    }

    if (payload.role === ActorType.USER) {
      const user = await this.prisma.user.findUnique({ where: { user_id: payload.sub } });
      if (!user || user.is_deleted || user.is_blocked) {
        throw new UnauthorizedException('User account is blocked or deleted');
      }
      if (!user.is_active || !user.is_verified) {
        throw new UnauthorizedException('User account is inactive or not verified');
      }
      return {
        id: user.user_id,
        idWithPrefix: user.user_id_with_prefix,
        role: ActorType.USER,
        gender: user.gender,
        mobile_number: user.mobile_number,
      };
    }

    throw new UnauthorizedException('Invalid token');
  }
}
