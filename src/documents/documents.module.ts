import { Discovery } from '../discovery.js';
import { Sessions, Access } from '../identity.js';
import { Module } from '@nestjs/common';
import { DocumentsController } from './documents.controller.js';
import { DocumentsStore } from './documents.store.js';

@Module({
  controllers: [Discovery, Sessions, DocumentsController],
  providers: [Access, DocumentsStore],
})
export class DocumentsModule {}
