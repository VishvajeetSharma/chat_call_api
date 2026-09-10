import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('Health')
@Controller('helth')
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'Check whether the API is running' })
  @ApiOkResponse({ description: 'API is running' })
  check(): { success: boolean; message: string } {
    return {
      success: true,
      message: 'API is running',
    };
  }
}