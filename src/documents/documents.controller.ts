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
  Head,
} from "@nestjs/common";
import { createHash } from "node:crypto";
import type { Response } from "express";
import { DocumentsStore } from "./documents.store.js";
import { DocumentRecord } from "./documents.store.js";

function makeEtag(data: unknown): string {
  const hash = createHash("sha256")
    .update(JSON.stringify(data))
    .digest("hex")
    .slice(0, 16);
  return `"${hash}"`;
}

@Controller("documents")
export class DocumentsController {
  // NestJS automatically injects DocumentsStore here!
  constructor(private readonly store: DocumentsStore) {}

  @Get()
  listDocuments(
    @Headers("if-none-match") ifNoneMatch: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const docs = this.store.findAll();
    const etag = makeEtag(docs);

    res.setHeader("ETag", etag);
    res.setHeader("Cache-Control", "private, must-revalidate");

    if (ifNoneMatch === etag) {
      res.status(HttpStatus.NOT_MODIFIED);
      return;
    }

    return docs;
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  createDocuments(
    @Body() body: { title?: string; mimeType?: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!body?.title?.trim() || !body?.mimeType?.includes("/")) {
      throw new BadRequestException("Both title and mimeType are required");
    }

    // 409
    if (this.store.hasTitle(body.title)) {
      throw new ConflictException("A document with that title already exists");
    }

    const created = this.store.create(body.title, body.mimeType);
    res.setHeader("Location", "/documents/" + created.id);
    res.setHeader("ETag", makeEtag(created));

    return created;
  }

  @Patch(":id")
  update(
    @Param("id") id: string,
    @Body() body: { title?: string; status?: DocumentRecord["status"] },
  ) {
    if (!this.store.findById(id))
      throw new NotFoundException("Document is not found");

    const updated = this.store.update(id, {
      ...body,
      updatedAt: new Date().toISOString(),
    });

    return updated;
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param("id") id: string) {
    this.store.delete(id);
  }

  @Head(":id")
  getbyId(@Param("id") id: string, @Res({ passthrough: true }) res: Response) {
    const document = this.store.findById(id);

    if (!document) {
      throw new NotFoundException("Document not found");
    }

    const etag = makeEtag(document);

    res.setHeader("ETag", etag);
    res.setHeader("Cache-Control", "private, must-revalidate");
  }
}
