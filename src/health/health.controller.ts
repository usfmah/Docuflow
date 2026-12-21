import { Controller, Get } from "@nestjs/common";

@Controller('health') 
export class HealthController {
    @Get()
    checkHealth() {
        return {
            status: 'ok',
            service: 'docuflow', 
            uptimeSeconds: Math.floor(process.uptime()),
            timestamp: new Date().toISOString(), 
            version: '0.1.0', 
            environment: process.env.NODE_ENV ?? "development"
        }
    }
}