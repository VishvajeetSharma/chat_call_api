import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Get()
  @Throttle({ health: { limit: 1, ttl: 60_000 } })
  @ApiOperation({ summary: 'Check whether the API is running' })
  @ApiOkResponse({ description: 'API is running' })
  check(): { success: boolean; message: string } {
    return {
      success: true,
      message: 'API is running',
    };
  }
}