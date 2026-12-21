import { db } from '../db.js';
import { metrics } from '../runtime.js';
import { ServiceUnavailableException } from '@nestjs/common';
import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get('ready')
  async ready() {
    try {
      await db.query('SELECT 1');
      return { status: 'ready', ...metrics };
    } catch {
      throw new ServiceUnavailableException();
    }
  }
  @Get()
  checkHealth() {
    return {
      status: 'ok',
      service: 'docuflow',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      version: '0.1.0',
      environment: process.env.NODE_ENV ?? 'development',
    };
  }
}
