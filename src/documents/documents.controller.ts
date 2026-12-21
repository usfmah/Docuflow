import {
  BadRequestException,
  NotFoundException,
  Body,
  ConflictException,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Patch,
  Param,
  Res,
  Delete,
  Query,
  Head,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { Response } from 'express';
import { DocumentsStore } from './documents.store.js';
import { DocumentRecord } from './documents.store.js';

function makeEtag(data: unknown): string {
  const hash = createHash('sha256')
    .update(JSON.stringify(data))
    .digest('hex')
    .slice(0, 16);
  return `"${hash}"`;
}

const VALID_STATUSES = new Set<DocumentRecord['status']>([
  'PENDING_UPLOAD',
  'QUEUED',
  'PROCESSING',
  'INDEXED',
  'FAILED',
]);

function titleOf(body: unknown, create = false) {
  if (
    !body ||
    typeof body !== 'object' ||
    !('title' in body) ||
    typeof body.title !== 'string' ||
    !body.title.trim() ||
    body.title.length > 160 ||
    Object.keys(body).some(
      (k) => k !== 'title' && !(create && k === 'mimeType'),
    )
  )
    throw new BadRequestException('Expected a title');
  return body.title.trim();
}

function integer(raw: unknown, fallback: number, min: number, max: number) {
  if (raw === undefined) return fallback;
  if (
    typeof raw !== 'string' ||
    !/^[0-9]+$/.test(raw) ||
    Number(raw) < min ||
    Number(raw) > max
  )
    throw new BadRequestException('Invalid page');
  return Number(raw);
}

@Controller('api/v1/workspaces/:workspaceId/documents')
export class DocumentsController {
  // NestJS automatically injects DocumentsStore here!
  constructor(private readonly store: DocumentsStore) {}
  @Get()
  listDocuments(
    @Param('workspaceId') workspaceId: string,
    @Query('status') status: DocumentRecord['status'] | undefined,
    @Query('limit') limitRaw: string | undefined,
    @Query('offset') offsetRaw: string | undefined,
    @Headers('if-none-match') ifNoneMatch: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (status !== undefined && !VALID_STATUSES.has(status)) {
      throw new BadRequestException(`Invalid status "${status}"`);
    }

    const limit = integer(limitRaw, 20, 1, 100);
    const offset = integer(offsetRaw, 0, 0, 100000);
    const { items, total } = this.store.listByWorkspace(workspaceId, {
      status,
      limit,
      offset,
    });

    const payload = {
      data: items,
      pagination: {
        total,
        limit,
        offset,
        hasMore: offset + items.length < total,
      },
    };

    const etag = makeEtag(payload);

    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'private, must-revalidate');

    if (ifNoneMatch === etag) {
      res.status(HttpStatus.NOT_MODIFIED);
      return;
    }

    return payload;
  }

  @Get(':documentId')
  getDocument(
    @Param('workspaceId') workspaceId: string,
    @Param('documentId') documentId: string,
  ) {
    const document = this.store.findOne(workspaceId, documentId);

    if (!document) {
      throw new NotFoundException('Document not found');
    }

    return document;
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  createDocuments(
    @Param('workspaceId') workspaceId: string,
    @Body() body: { title?: string; mimeType?: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    const title = titleOf(body, true);
    if (body.mimeType !== 'text/plain')
      throw new BadRequestException('Only text/plain');
    if (this.store.hasTitle(workspaceId, title)) throw new ConflictException();
    const created = this.store.create(workspaceId, title, body.mimeType);
    res.setHeader(
      'Location',
      `/api/v1/workspaces/${workspaceId}/documents/${created.id}`,
    );
    res.setHeader('ETag', makeEtag(created));

    return created;
  }

  @Patch(':documentId')
  update(
    @Param('workspaceId') workspaceId: string,
    @Param('documentId') documentId: string,
    @Body() body: { title?: string; status?: DocumentRecord['status'] },
  ) {
    if (!this.store.findOne(workspaceId, documentId))
      throw new NotFoundException('Document is not found');

    const title = titleOf(body);
    if (
      this.store
        .listByWorkspace(workspaceId, { limit: Infinity, offset: 0 })
        .items.some(
          (d) =>
            d.id !== documentId &&
            d.title.toLowerCase() === title.toLowerCase(),
        )
    )
      throw new ConflictException();
    return this.store.update(workspaceId, documentId, {
      title,
      updatedAt: new Date().toISOString(),
    });
  }

  @Delete(':documentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Param('workspaceId') workspaceId: string,
    @Param('documentId') documentId: string,
  ) {
    this.store.delete(workspaceId, documentId);
  }

  @Head(':documentId')
  getbyId(
    @Param('workspaceId') workspaceId: string,
    @Param('documentId') documentId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const document = this.store.findOne(workspaceId, documentId);

    if (!document) {
      throw new NotFoundException('Document not found');
    }

    const etag = makeEtag(document);

    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'private, must-revalidate');
  }
}
