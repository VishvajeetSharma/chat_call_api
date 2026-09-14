import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { AdminLoginDto } from './dto/admin-login.dto';
import { UserLoginDto } from './dto/user-login.dto';
import { LoginResponseDto } from './dto/login-response.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { SendOtpDto } from './dto/send-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { ActorTypesGuard } from './guards/actor-types.guard';
import { ActorTypes } from './decorators/actor-types.decorator';
import { CurrentActor } from './decorators/current-actor.decorator';
import { CurrentActorPayload } from './strategies/jwt.strategy';
import { ActorType } from '../common/enums';
import type { Request } from 'express';
import { OtpService } from '../otp/otp.service';

@ApiTags('Auth')
@Controller('auth')
@SkipThrottle({ default: true, strict: true }) // Auth routes only use the 'auth' throttler
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly otpService: OtpService,
  ) {}

  @Post('admin/login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ auth: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Admin login' })
  @ApiBody({ schema: {
    type: 'object',
    properties: {
      identifier: { type: 'string', example: 'admin@example.com or +919876543210', description: 'Email or mobile' },
      password: { type: 'string', example: 'StrongP@ss123' },
      device_id: { type: 'string', example: 'Chrome on Windows' },
    },
    required: ['identifier', 'password']
  } })
  @ApiOkResponse({ description: 'Login successful', type: LoginResponseDto })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials' })
  @ApiForbiddenResponse({ description: 'Account not active / not verified' })
  async adminLogin(
    @Body() dto: AdminLoginDto,
    @Req() req: Request,
  ): Promise<{ success: boolean; message: string; data: LoginResponseDto }> {
    // IP is read from the request itself, never trusted from the request body.
    const result = await this.authService.loginAdmin(dto, req.ip);
    return { success: true, message: 'Admin login successful', data: result };
  }

  @Post('user/login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ auth: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'User login' })
  @ApiBody({ schema: {
    type: 'object',
    properties: {
      identifier: { type: 'string', example: 'john_doe or +919876543210', description: 'username or mobile' },
      password: { type: 'string', example: 'StrongP@ss123' },
    },
    required: ['identifier', 'password']
  } })
  @ApiOkResponse({ description: 'Login successful', type: LoginResponseDto })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials' })
  @ApiForbiddenResponse({ description: 'Account blocked / deleted / mobile not verified / pending admin verification',
    schema: {
      example: {
        success: false,
        statusCode: 403,
        error: 'Forbidden',
        message: 'Please verify your mobile number before logging in',
        path: '/auth/user/login',
        timestamp: new Date().toISOString(),
        data: { mobile: '+919876543210' }
      }
    }
  })
  async userLogin(@Body() dto: UserLoginDto): Promise<{ success: boolean; message: string; data: LoginResponseDto }> {
    const result = await this.authService.loginUser(dto);
    return { success: true, message: 'User login successful', data: result };
  }

  @Post('send-otp')
  @HttpCode(HttpStatus.OK)
  @Throttle({ auth: { limit: 1, ttl: 60_000 } })
  @ApiOperation({ summary: 'Send a 6-digit OTP to a valid Indian mobile number via Fast2SMS' })
  @ApiBody({ type: SendOtpDto })
  @ApiResponse({ status: 200, description: 'OTP sent successfully', schema: { example: { success: true, message: 'OTP sent successfully' } } })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiResponse({ status: 429, description: 'Resend cooldown or rate limit' })
  async sendOtp(@Body() dto: SendOtpDto): Promise<{ success: boolean; message: string }> {
    return this.otpService.sendOtp(dto.mobile);
  }

  @Post('verify-otp')
  @HttpCode(HttpStatus.OK)
  @Throttle({ auth: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Verify a 6-digit OTP sent to a mobile number' })
  @ApiBody({ type: VerifyOtpDto })
  @ApiResponse({ status: 200, description: 'OTP verification outcome', schema: { example: { success: true, message: 'OTP verified successfully' } } })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  async verifyOtp(@Body() dto: VerifyOtpDto): Promise<{ success: boolean; message: string }> {
    return this.otpService.verifyOtp(dto.mobile, dto.otp);
  }

  @Post('admin/refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Exchange a valid admin refresh token for a new access/refresh token pair' })
  @ApiOkResponse({ description: 'Token refreshed successfully', type: LoginResponseDto })
  @ApiUnauthorizedResponse({ description: 'Invalid or expired refresh token' })
  async refreshAdminToken(
    @Body() dto: RefreshTokenDto,
  ): Promise<{ success: boolean; message: string; data: LoginResponseDto }> {
    const result = await this.authService.refreshAdminToken(dto);
    return { success: true, message: 'Token refreshed successfully', data: result };
  }

  @Post('admin/logout')
  @HttpCode(HttpStatus.OK)
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Logout the current admin (revokes their stored refresh token)' })
  @ApiOkResponse({ description: 'Logged out successfully' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid token' })
  async logoutAdmin(@CurrentActor() actor: CurrentActorPayload): Promise<{ success: boolean; message: string }> {
    await this.authService.logoutAdmin(actor.id);
    return { success: true, message: 'Logged out successfully' };
  }

  @Post('user/logout')
  @HttpCode(HttpStatus.OK)
  @Throttle({ auth: { limit: 10, ttl: 60_000 } })
  @UseGuards(JwtAuthGuard, ActorTypesGuard)
  @ActorTypes(ActorType.USER)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Logout the current user — revokes both tokens and saves logout time' })
  @ApiOkResponse({ description: 'Logged out successfully' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid token' })
  async logoutUser(@CurrentActor() actor: CurrentActorPayload): Promise<{ success: boolean; message: string }> {
    await this.authService.logoutUser(actor.id);
    return { success: true, message: 'Logged out successfully' };
  }

  @Get('profile')
  @Throttle({ auth: { limit: 20, ttl: 60_000 } })
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: "Get the current authenticated actor's own profile (admin or user)" })
  @ApiOkResponse({ description: 'Profile fetched successfully' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid token' })
  async getProfile(@CurrentActor() actor: CurrentActorPayload) {
    const profile = await this.authService.getProfile(actor);
    return { success: true, message: 'Profile fetched successfully', data: profile };
  }
}
