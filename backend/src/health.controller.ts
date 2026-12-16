import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Get()
  check() {
    return {
      status: 'ok',
      app: 'DR saleh sabry',
      language: 'ar',
      currency: 'EGP',
      timestamp: new Date().toISOString(),
    };
  }
}
