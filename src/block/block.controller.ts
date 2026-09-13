import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Query, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { BlockService } from './block.service';
import { BlockUserDto } from './dto/block-user.dto';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ActorTypesGuard } from '../auth/guards/actor-types.guard';
import { ActorTypes } from '../auth/decorators/actor-types.decorator';
import { CurrentActor } from '../auth/decorators/current-actor.decorator';
import { CurrentActorPayload } from '../auth/strategies/jwt.strategy';
import { ActorType } from '../common/enums';

@ApiTags('Block')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard, ActorTypesGuard)
@ActorTypes(ActorType.USER)
@ApiForbiddenResponse({ description: 'Only users can access this resource' })
@Controller('blocks')
@SkipThrottle({ auth: true }) // Block routes don't use the auth throttler
export class BlockController {
  constructor(private readonly service: BlockService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Block another user' })
  @ApiOkResponse({ description: 'User blocked successfully' })
  @ApiBadRequestResponse({ description: 'Cannot block yourself' })
  @ApiNotFoundResponse({ description: 'User not found' })
  @ApiConflictResponse({ description: 'User is already blocked' })
  async blockUser(
    @CurrentActor() actor: CurrentActorPayload,
    @Body() dto: BlockUserDto,
  ): Promise<{ success: boolean; message: string }> {
    await this.service.blockUser(actor.id, dto);
    return { success: true, message: 'User blocked successfully' };
  }

  @Get()
  @ApiOperation({ summary: "List the current user's blocked users" })
  @ApiOkResponse({ description: 'Paginated list of blocked users' })
  async myBlockedUsers(@CurrentActor() actor: CurrentActorPayload, @Query() query: PaginationQueryDto) {
    const result = await this.service.myBlockedUsers(actor.id, query);
    return { success: true, message: 'Blocked users fetched successfully', ...result };
  }

  @Delete(':blockedUserId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Unblock a user' })
  @ApiOkResponse({ description: 'User unblocked successfully' })
  @ApiNotFoundResponse({ description: 'You have not blocked this user' })
  async unblockUser(
    @CurrentActor() actor: CurrentActorPayload,
    @Param('blockedUserId') blockedUserId: string,
  ): Promise<{ success: boolean; message: string }> {
    await this.service.unblockUser(actor.id, blockedUserId);
    return { success: true, message: 'User unblocked successfully' };
  }
}
