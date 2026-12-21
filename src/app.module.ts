import { Worker } from './work.js';
import { Database } from './db.js';
import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module.js';
import { DocumentsModule } from './documents/documents.module.js';
@Module({
  providers: [Database, Worker],
  imports: [HealthModule, DocumentsModule],
})
export class AppModule {}
