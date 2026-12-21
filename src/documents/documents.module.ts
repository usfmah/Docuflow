import { Module } from '@nestjs/common';
import { DocumentsController } from './documents.controller.js';
import { DocumentsStore } from './documents.store.js';

@Module({
  controllers: [DocumentsController],
  providers: [DocumentsStore],
})
export class DocumentsModule {}
