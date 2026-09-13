import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { MasterTokenConfigService } from './master-token-config.service';
import { CreateMasterTokenConfigDto } from './dto/create-master-token-config.dto';
import { UpdateMasterTokenConfigDto } from './dto/update-master-token-config.dto';
import { MasterTokenConfigResponseDto } from './dto/master-token-config-response.dto';
import { ListMasterTokenConfigQueryDto } from './dto/list-master-token-config-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ActorTypesGuard } from '../auth/guards/actor-types.guard';
import { ActorTypes } from '../auth/decorators/actor-types.decorator';
import { ActorType } from '../common/enums';

@ApiTags('Master Token Config')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard, ActorTypesGuard)
@ActorTypes(ActorType.ADMIN)
@ApiForbiddenResponse({ description: 'Only admins can access this resource' })
@Controller('master-token-config')
@SkipThrottle({ auth: true }) // Token config routes don't use the auth throttler
export class MasterTokenConfigController {
  constructor(private readonly service: MasterTokenConfigService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a token-usage config for a feature (admin only)' })
  @ApiCreatedResponse({ description: 'Created successfully', type: MasterTokenConfigResponseDto })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiConflictResponse({ description: 'A config for this feature_name and usage_unit already exists' })
  async create(
    @Body() dto: CreateMasterTokenConfigDto,
  ): Promise<{ success: boolean; message: string; data: MasterTokenConfigResponseDto }> {
    const data = await this.service.create(dto);
    return { success: true, message: 'Usage config created successfully', data };
  }

  @Get()
  @ApiOperation({ summary: 'List usage configs with pagination, search and filters (admin only)' })
  @ApiOkResponse({ description: 'Paginated list of usage configs' })
  async findAll(@Query() query: ListMasterTokenConfigQueryDto) {
    const result = await this.service.findAll(query);
    return { success: true, message: 'Usage configs fetched successfully', ...result };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single usage config by id (admin only)' })
  @ApiOkResponse({ description: 'Usage config fetched successfully', type: MasterTokenConfigResponseDto })
  @ApiNotFoundResponse({ description: 'Usage config not found' })
  async findOne(
    @Param('id') id: string,
  ): Promise<{ success: boolean; message: string; data: MasterTokenConfigResponseDto }> {
    const data = await this.service.findOne(id);
    return { success: true, message: 'Usage config fetched successfully', data };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a usage config (admin only)' })
  @ApiOkResponse({ description: 'Usage config updated successfully', type: MasterTokenConfigResponseDto })
  @ApiNotFoundResponse({ description: 'Usage config not found' })
  @ApiConflictResponse({ description: 'A config for this feature_name and usage_unit already exists' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateMasterTokenConfigDto,
  ): Promise<{ success: boolean; message: string; data: MasterTokenConfigResponseDto }> {
    const data = await this.service.update(id, dto);
    return { success: true, message: 'Usage config updated successfully', data };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a usage config (admin only)' })
  @ApiOkResponse({ description: 'Usage config deleted successfully' })
  @ApiNotFoundResponse({ description: 'Usage config not found' })
  async remove(@Param('id') id: string): Promise<{ success: boolean; message: string }> {
    await this.service.remove(id);
    return { success: true, message: 'Usage config deleted successfully' };
  }
}
