import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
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
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { UserService } from './user.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UserResponseDto } from './dto/user-response.dto';
import { AdminUserResponseDto } from './dto/admin-user-response.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { VerifyMobileDto } from './dto/verify-mobile.dto';
import { CheckUsernameDto } from './dto/check-username.dto';
import { CheckMobileDto } from './dto/check-mobile.dto';
import { ExistenceCheckResponseDto } from './dto/existence-check-response.dto';
import { UpdateOwnProfileDto } from './dto/update-own-profile.dto';
import { UpdateUserByAdminDto } from './dto/update-user-by-admin.dto';
import { BlockUserByAdminDto } from './dto/block-user-by-admin.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ActorTypesGuard } from '../auth/guards/actor-types.guard';
import { ActorTypes } from '../auth/decorators/actor-types.decorator';
import { CurrentActor } from '../auth/decorators/current-actor.decorator';
import { ActorType } from '../common/enums';
import { imageUploadOptions, buildFileUrl } from '../common/config/multer.config';
import { CurrentActorPayload } from '../auth/strategies/jwt.strategy';
import { AuthService } from '../auth/auth.service';

const PROFILE_PICTURE_SUBFOLDER = 'profile-pictures';

@ApiTags('User')
@Controller('users')
@SkipThrottle({ auth: true }) // User routes don't use the auth throttler
export class UserController {
  constructor(
    private readonly userService: UserService,
    private readonly authService: AuthService,
  ) {}

  @Get('check-username')
  @HttpCode(HttpStatus.OK)
  @Throttle({ strict: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Check whether a username is already taken' })
  @ApiOkResponse({ description: 'Existence check result', type: ExistenceCheckResponseDto })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  async checkUsername(
    @Query() query: CheckUsernameDto,
  ): Promise<{ success: boolean; message: string; data: ExistenceCheckResponseDto }> {
    const result = await this.userService.checkUsernameExists(query.username);
    return { success: true, message: 'Username availability checked', data: result };
  }

  @Get('check-mobile')
  @HttpCode(HttpStatus.OK)
  @Throttle({ strict: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Login-style mobile existence check: existing user receives JWT tokens, otherwise a sign-up message is returned' })
  @ApiOkResponse({ description: 'Existing user login response or not-registered sign-up message' })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  async checkMobile(
    @Query() query: CheckMobileDto,
  ): Promise<{ success: boolean; message: string; data?: ExistenceCheckResponseDto | any }> {
    const result = await this.userService.checkMobileExists(query.mobile);

    if (!result.exists) {
      return {
        success: false,
        message: 'User not registered, sign up first',
      };
    }

    const loginResult = await this.authService.loginUserByMobile(query.mobile);
    return {
      success: true,
      message: 'User login successful',
      data: loginResult,
    };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ strict: { limit: 5, ttl: 60_000 } })
  @UseInterceptors(FileInterceptor('profile_picture', imageUploadOptions(PROFILE_PICTURE_SUBFOLDER)))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Register a new user (multipart/form-data — supports an optional profile picture file)' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        username: { type: 'string', example: 'john_doe' },
        full_name: { type: 'string', example: 'John Doe' },
        mobile: { type: 'string', example: '+919876543210' },
        gender: { type: 'string', enum: ['male', 'female', 'other'] },
        password: { type: 'string', example: 'StrongP@ss123' },
        bio: { type: 'string' },
        profile_picture: { type: 'string', format: 'binary', description: 'Optional image file' },
      },
      required: ['username', 'full_name', 'mobile', 'gender', 'password'],
    },
  })
  @ApiCreatedResponse({ description: 'User created successfully', type: UserResponseDto })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiConflictResponse({ description: 'username or mobile already exists' })
  async create(
    @Body() dto: CreateUserDto,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<{ success: boolean; message: string; data: UserResponseDto }> {
    const profilePictureUrl = file ? buildFileUrl(PROFILE_PICTURE_SUBFOLDER, file.filename) : undefined;
    const user = await this.userService.create(dto, profilePictureUrl);
    return { success: true, message: 'User registered successfully', data: user };
  }

  @Patch('verify-mobile')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Mark a user's mobile number as verified",
    description:
      'The OTP itself is verified on the frontend; this endpoint only records the outcome ' +
      'by flipping is_mobile_verified to true.',
  })
  @ApiOkResponse({ description: 'Mobile number verified', type: UserResponseDto })
  @ApiNotFoundResponse({ description: 'No user found with this mobile number' })
  async verifyMobile(
    @Body() dto: VerifyMobileDto,
  ): Promise<{ success: boolean; message: string; data: UserResponseDto }> {
    const user = await this.userService.verifyMobile(dto.mobile);
    return { success: true, message: 'Mobile number verified successfully', data: user };
  }

  // NOTE: 'profile' must stay a literal, static route declared before the dynamic ':id'
  // routes below it, or Nest would match PATCH /users/profile as PATCH /users/:id instead.
  @Patch('profile')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.USER)
  @UseInterceptors(FileInterceptor('profile_picture', imageUploadOptions(PROFILE_PICTURE_SUBFOLDER)))
  @ApiBearerAuth('access-token')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: "Update the current user's own profile (optionally with a new profile picture)" })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        full_name: { type: 'string' },
        bio: { type: 'string' },
        profile_picture: { type: 'string', format: 'binary', description: 'Optional image file' },
      },
    },
  })
  @ApiOkResponse({ description: 'Profile updated successfully', type: UserResponseDto })
  @ApiForbiddenResponse({ description: 'Only users can access this endpoint' })
  async updateOwnProfile(
    @CurrentActor() actor: CurrentActorPayload,
    @Body() dto: UpdateOwnProfileDto,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<{ success: boolean; message: string; data: UserResponseDto }> {
    const profilePictureUrl = file ? buildFileUrl(PROFILE_PICTURE_SUBFOLDER, file.filename) : undefined;
    const user = await this.userService.updateOwnProfile(actor, dto, profilePictureUrl);
    return { success: true, message: 'Profile updated successfully', data: user };
  }

  @Get()
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN, ActorType.USER)
  @ApiBearerAuth('access-token')
  @ApiOperation({
    summary: 'List users (visibility depends on the requesting role)',
    description:
      'Admin: sees all users, with an optional status filter. ' +
      'User: never sees their own gender bucket (a male user sees female+other, etc.), only ' +
      'ever sees users with status=verified, and never sees themselves or anyone in a ' +
      'blocking relationship with them (either direction) — all enforced server-side ' +
      'regardless of query params.',
  })
  @ApiOkResponse({ description: 'Paginated list of users' })
  @ApiForbiddenResponse({ description: 'Requires a valid admin or user token' })
  async findAll(@CurrentActor() actor: CurrentActorPayload, @Query() query: ListUsersQueryDto) {
    const result = await this.userService.findAll(actor, query);
    return { success: true, message: 'Users fetched successfully', ...result };
  }

  @Patch(':id/verify')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Admin approves a pending_verification user (status -> verified)' })
  @ApiOkResponse({ description: 'User verified successfully', type: UserResponseDto })
  @ApiForbiddenResponse({ description: 'Only admins can verify users' })
  @ApiNotFoundResponse({ description: 'User not found' })
  @ApiConflictResponse({ description: 'User is not pending verification' })
  async verifyUser(@Param('id') id: string): Promise<{ success: boolean; message: string; data: UserResponseDto }> {
    const user = await this.userService.verifyByAdmin(id);
    return { success: true, message: 'User verified successfully', data: user };
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get full details for any user, including moderation fields (admin only)' })
  @ApiOkResponse({ description: 'User fetched successfully', type: AdminUserResponseDto })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  @ApiNotFoundResponse({ description: 'User not found' })
  async findOneForAdmin(
    @Param('id') id: string,
  ): Promise<{ success: boolean; message: string; data: AdminUserResponseDto }> {
    const data = await this.userService.findOneForAdmin(id);
    return { success: true, message: 'User fetched successfully', data };
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @UseInterceptors(FileInterceptor('profile_picture', imageUploadOptions(PROFILE_PICTURE_SUBFOLDER)))
  @ApiBearerAuth('access-token')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: "Update any user's profile fields (admin only)" })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        full_name: { type: 'string' },
        bio: { type: 'string' },
        gender: { type: 'string', enum: ['male', 'female', 'other'] },
        profile_picture: { type: 'string', format: 'binary', description: 'Optional image file' },
      },
    },
  })
  @ApiOkResponse({ description: 'User updated successfully', type: AdminUserResponseDto })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  @ApiNotFoundResponse({ description: 'User not found' })
  async updateByAdmin(
    @Param('id') id: string,
    @Body() dto: UpdateUserByAdminDto,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<{ success: boolean; message: string; data: AdminUserResponseDto }> {
    const profilePictureUrl = file ? buildFileUrl(PROFILE_PICTURE_SUBFOLDER, file.filename) : undefined;
    const data = await this.userService.updateByAdmin(id, dto, profilePictureUrl);
    return { success: true, message: 'User updated successfully', data };
  }

  @Patch(':id/block')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Block a user platform-wide (admin only) — status -> blocked' })
  @ApiOkResponse({ description: 'User blocked successfully', type: AdminUserResponseDto })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  @ApiNotFoundResponse({ description: 'User not found' })
  @ApiConflictResponse({ description: 'User is already blocked or is deleted' })
  async blockByAdmin(
    @Param('id') id: string,
    @Body() dto: BlockUserByAdminDto,
  ): Promise<{ success: boolean; message: string; data: AdminUserResponseDto }> {
    const data = await this.userService.blockByAdmin(id, dto);
    return { success: true, message: 'User blocked successfully', data };
  }

  @Patch(':id/unblock')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Unblock a user (admin only) — status -> verified' })
  @ApiOkResponse({ description: 'User unblocked successfully', type: AdminUserResponseDto })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  @ApiNotFoundResponse({ description: 'User not found' })
  @ApiConflictResponse({ description: 'User is not blocked' })
  async unblockByAdmin(
    @Param('id') id: string,
  ): Promise<{ success: boolean; message: string; data: AdminUserResponseDto }> {
    const data = await this.userService.unblockByAdmin(id);
    return { success: true, message: 'User unblocked successfully', data };
  }

  @Patch(':id/restore')
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Restore a soft-deleted user (admin only) — status -> pending_verification' })
  @ApiOkResponse({ description: 'User restored successfully', type: AdminUserResponseDto })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  @ApiNotFoundResponse({ description: 'User not found' })
  @ApiConflictResponse({ description: 'User is not deleted' })
  async restoreByAdmin(
    @Param('id') id: string,
  ): Promise<{ success: boolean; message: string; data: AdminUserResponseDto }> {
    const data = await this.userService.restoreByAdmin(id);
    return { success: true, message: 'User restored successfully', data };
  }

  @Delete('me')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.USER)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Delete own account (user only) — status -> deleted, session revoked' })
  @ApiOkResponse({ description: 'Account deleted successfully' })
  @ApiForbiddenResponse({ description: 'Only users can access this endpoint' })
  @ApiConflictResponse({ description: 'Account is already deleted' })
  async deleteSelf(@CurrentActor() actor: CurrentActorPayload): Promise<{ success: boolean; message: string }> {
    await this.userService.deleteSelf(actor);
    return { success: true, message: 'Account deleted successfully' };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Soft-delete a user (admin only) — status -> deleted' })
  @ApiOkResponse({ description: 'User deleted successfully' })
  @ApiForbiddenResponse({ description: 'Only admins can access this endpoint' })
  @ApiNotFoundResponse({ description: 'User not found' })
  @ApiConflictResponse({ description: 'User is already deleted' })
  async deleteByAdmin(@Param('id') id: string): Promise<{ success: boolean; message: string }> {
    await this.userService.deleteByAdmin(id);
    return { success: true, message: 'User deleted successfully' };
  }
}
