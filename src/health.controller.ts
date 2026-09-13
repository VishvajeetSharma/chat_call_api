import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';

@ApiTags('Health')
@Controller('health')
@SkipThrottle({ auth: true, strict: true }) // Health only uses the default throttler
export class HealthController {
  @Get()
  @Throttle({ default: { limit: 1, ttl: 60_000 } })
  @ApiOperation({ summary: 'Check whether the API is running' })
  @ApiOkResponse({ description: 'API is running' })
  check(): { success: boolean; message: string } {
    return {
      success: true,
      message: 'API is running',
    };
  }
}