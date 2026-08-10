import { ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAdminDto } from './dto/create-admin.dto';
import { UpdateAdminProfileDto } from './dto/update-admin-profile.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { generatePrefixCode } from '../common/utils/id-prefix.util';
import { plainToInstance } from 'class-transformer';
import { AdminResponseDto } from './dto/admin-response.dto';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateAdminDto): Promise<AdminResponseDto> {
    // Check for existing mobile_number or email (both must be unique)
    const existing = await this.prisma.admin.findFirst({
      where: {
        OR: [{ mobile_number: dto.mobile_number }, { email: dto.email }],
      },
    });

    if (existing) {
      if (existing.mobile_number === dto.mobile_number) {
        throw new ConflictException('mobile_number already exists');
      }
      if (existing.email === dto.email) {
        throw new ConflictException('email already exists');
      }
    }

    const adminCount = await this.prisma.admin.count();
    const admin_id_with_prefix = generatePrefixCode('A', adminCount);

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const admin = await this.prisma.admin.create({
      data: {
        admin_id_with_prefix,
        full_name: dto.full_name,
        mobile_number: dto.mobile_number,
        email: dto.email,
        password: hashedPassword,
        role: dto.role as any,
        // There is no separate admin-verification step in this API's flow (unlike users,
        // who are verified by an admin), so a newly registered admin is immediately usable.
        is_mobile_verified: true,
        is_verified: true,
        is_active: true,
      },
    });

    return plainToInstance(AdminResponseDto, admin, { excludeExtraneousValues: true });
  }

  /** Updates the calling admin's own profile. mobile_number/email must remain unique across admins. */
  async updateProfile(
    adminId: string,
    dto: UpdateAdminProfileDto,
    profilePictureUrl?: string,
  ): Promise<AdminResponseDto> {
    const admin = await this.prisma.admin.findUnique({ where: { admin_id: adminId } });
    if (!admin) {
      throw new NotFoundException('Admin not found');
    }

    if (dto.mobile_number && dto.mobile_number !== admin.mobile_number) {
      const existing = await this.prisma.admin.findUnique({ where: { mobile_number: dto.mobile_number } });
      if (existing) {
        throw new ConflictException('mobile_number already exists');
      }
    }
    if (dto.email && dto.email !== admin.email) {
      const existing = await this.prisma.admin.findUnique({ where: { email: dto.email } });
      if (existing) {
        throw new ConflictException('email already exists');
      }
    }

    const updated = await this.prisma.admin.update({
      where: { admin_id: adminId },
      data: {
        full_name: dto.full_name,
        mobile_number: dto.mobile_number,
        email: dto.email,
        profile_picture: profilePictureUrl ?? undefined,
      },
    });

    return plainToInstance(AdminResponseDto, updated, { excludeExtraneousValues: true });
  }

  /** Changes the calling admin's own password after verifying the current one. */
  async changePassword(adminId: string, dto: ChangePasswordDto): Promise<void> {
    const admin = await this.prisma.admin.findUnique({ where: { admin_id: adminId } });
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
      where: { admin_id: adminId },
      data: { password: hashedPassword, refresh_token: null },
    });
  }
}
