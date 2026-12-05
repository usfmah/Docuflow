import { Controller, Get } from "@nestjs/common";
import { timestamp } from "rxjs";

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
            enviroment: process.env.NODE_ENV ?? "development"
        }
    }
}