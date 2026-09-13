import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { CreateAdminDto } from './dto/create-admin.dto';
import { AdminResponseDto } from './dto/admin-response.dto';
import { UpdateAdminProfileDto } from './dto/update-admin-profile.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ActorTypesGuard } from '../auth/guards/actor-types.guard';
import { ActorTypes } from '../auth/decorators/actor-types.decorator';
import { CurrentActor } from '../auth/decorators/current-actor.decorator';
import { CurrentActorPayload } from '../auth/strategies/jwt.strategy';
import { ActorType } from '../common/enums';
import { imageUploadOptions, buildFileUrl } from '../common/config/multer.config';

const ADMIN_PICTURE_SUBFOLDER = 'admin-pictures';

@ApiTags('Admin')
@Controller('admins')
@SkipThrottle({ auth: true }) // Admin routes don't use the auth throttler
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ strict: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Create a new admin user' })
  @ApiCreatedResponse({ description: 'Admin created successfully', type: AdminResponseDto })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiConflictResponse({ description: 'mobile or email already exists' })
  async create(@Body() dto: CreateAdminDto): Promise<{ success: boolean; message: string; data: AdminResponseDto }> {
    const admin = await this.adminService.create(dto);
    return {
      success: true,
      message: 'Admin created successfully',
      data: admin,
    };
  }

  @Patch('profile')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @UseInterceptors(FileInterceptor('profile_picture', imageUploadOptions(ADMIN_PICTURE_SUBFOLDER)))
  @ApiBearerAuth('access-token')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: "Update the current admin's own profile (optionally with a new profile picture)" })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        full_name: { type: 'string' },
        mobile: { type: 'string' },
        email: { type: 'string' },
        profile_picture: { type: 'string', format: 'binary', description: 'Optional image file' },
      },
    },
  })
  @ApiOkResponse({ description: 'Profile updated successfully', type: AdminResponseDto })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiConflictResponse({ description: 'mobile or email already exists' })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  async updateProfile(
    @CurrentActor() actor: CurrentActorPayload,
    @Body() dto: UpdateAdminProfileDto,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<{ success: boolean; message: string; data: AdminResponseDto }> {
    const profilePictureUrl = file ? buildFileUrl(ADMIN_PICTURE_SUBFOLDER, file.filename) : undefined;
    const admin = await this.adminService.updateProfile(actor.id, dto, profilePictureUrl);
    return { success: true, message: 'Profile updated successfully', data: admin };
  }

  @Patch('change-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ strict: { limit: 3, ttl: 60_000 } })
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: "Change the current admin's own password" })
  @ApiOkResponse({ description: 'Password changed successfully' })
  @ApiUnauthorizedResponse({ description: 'old_password is incorrect' })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  async changePassword(
    @CurrentActor() actor: CurrentActorPayload,
    @Body() dto: ChangePasswordDto,
  ): Promise<{ success: boolean; message: string }> {
    await this.adminService.changePassword(actor.id, dto);
    return { success: true, message: 'Password changed successfully' };
  }
}
