import { ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { plainToInstance } from 'class-transformer';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAdminDto } from './dto/create-admin.dto';
import { UpdateAdminProfileDto } from './dto/update-admin-profile.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { AdminResponseDto } from './dto/admin-response.dto';
import { parseId } from '../common/utils/parse-id.util';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateAdminDto): Promise<AdminResponseDto> {
    const existing = await this.prisma.admin.findFirst({
      where: {
        OR: [{ email: dto.email }, ...(dto.mobile ? [{ mobile: dto.mobile }] : [])],
      },
    });

    if (existing) {
      if (existing.email === dto.email) {
        throw new ConflictException('email already exists');
      }
      throw new ConflictException('mobile already exists');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const admin = await this.prisma.admin.create({
      data: {
        full_name: dto.full_name,
        email: dto.email,
        mobile: dto.mobile,
        password: hashedPassword,
        // There is no separate admin-approval step in this API's flow (unlike users, who are
        // verified by an admin), so a newly registered admin is immediately usable.
        is_email_verified: true,
        is_mobile_verified: !!dto.mobile,
      },
    });

    return plainToInstance(AdminResponseDto, admin, { excludeExtraneousValues: true });
  }

  /** Updates the calling admin's own profile. mobile/email must remain unique across admins. */
  async updateProfile(
    adminId: string,
    dto: UpdateAdminProfileDto,
    profilePictureUrl?: string,
  ): Promise<AdminResponseDto> {
    const id = parseId(adminId);
    const admin = await this.prisma.admin.findUnique({ where: { id } });
    if (!admin) {
      throw new NotFoundException('Admin not found');
    }

    if (dto.mobile && dto.mobile !== admin.mobile) {
      const existing = await this.prisma.admin.findUnique({ where: { mobile: dto.mobile } });
      if (existing) {
        throw new ConflictException('mobile already exists');
      }
    }
    if (dto.email && dto.email !== admin.email) {
      const existing = await this.prisma.admin.findUnique({ where: { email: dto.email } });
      if (existing) {
        throw new ConflictException('email already exists');
      }
    }

    const updated = await this.prisma.admin.update({
      where: { id },
      data: {
        full_name: dto.full_name,
        mobile: dto.mobile,
        email: dto.email,
        profile_picture: profilePictureUrl ?? undefined,
      },
    });

    return plainToInstance(AdminResponseDto, updated, { excludeExtraneousValues: true });
  }

  /** Changes the calling admin's own password after verifying the current one. */
  async changePassword(adminId: string, dto: ChangePasswordDto): Promise<void> {
    const id = parseId(adminId);
    const admin = await this.prisma.admin.findUnique({ where: { id } });
    if (!admin) {
      throw new NotFoundException('Admin not found');
    }

    const matches = await bcrypt.compare(dto.old_password, admin.password);
    if (!matches) {
      throw new UnauthorizedException('old_password is incorrect');
    }

    const hashedPassword = await bcrypt.hash(dto.new_password, 10);

    // Changing the password revokes any outstanding refresh token, forcing re-login on other devices.
    await this.prisma.admin.update({
      where: { id },
      data: { password: hashedPassword, refresh_token: null },
    });
  }
}
