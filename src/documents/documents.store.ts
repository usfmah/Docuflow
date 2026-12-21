import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { NotFoundException } from '@nestjs/common';

export interface DocumentRecord {
  id: string;
  title: string;
  mimeType: string;
  workspaceId: string;
  status: 'PENDING_UPLOAD' | 'QUEUED' | 'PROCESSING' | 'INDEXED' | 'FAILED';
  updatedAt: string;
}

@Injectable()
export class DocumentsStore {
  private readonly items = new Map<string, DocumentRecord>();

  listByWorkspace(
    workspaceId: string,
    options: {
      status?: DocumentRecord['status'];
      limit: number;
      offset: number;
    },
  ): { items: DocumentRecord[]; total: number } {
    const { status, limit, offset } = options;

    // filterd by workspace
    let docs = Array.from(this.items.values()).filter(
      (document) => document.workspaceId === workspaceId,
    );
    // optional status filter
    if (status) {
      docs = docs.filter((doc) => doc.status === status);
    }

    //total before pagination
    const total = docs.length;

    // pagination:
    const items = docs.slice(offset, offset + limit);

    return { items, total };
  }

  findOne(workspaceId: string, documentId: string): DocumentRecord | undefined {
    const document = this.items.get(documentId);

    if (!document || document.workspaceId !== workspaceId) {
      return undefined;
    }

    return document;
  }

  hasTitle(workspaceId: string, title: string): boolean {
    const target = title.trim().toLowerCase();

    return Array.from(this.items.values()).some(
      (doc) =>
        doc.workspaceId === workspaceId &&
        doc.title.trim().toLowerCase() === target,
    );
  }

  create(workspaceId: string, title: string, mimeType: string): DocumentRecord {
    const doc: DocumentRecord = {
      id: `doc_${randomUUID()}`,
      title: title.trim(),
      mimeType: mimeType.trim(),
      status: 'PENDING_UPLOAD',
      workspaceId: workspaceId,
      updatedAt: new Date().toISOString(),
    };

    this.items.set(doc.id, doc);

    return doc;
  }

  update(
    workspaceId: string,
    documentId: string,
    partial: Partial<Omit<DocumentRecord, 'id' | 'workspaceId'>>,
  ): DocumentRecord {
    const document = this.items.get(documentId);

    if (!document || document.workspaceId !== workspaceId) {
      throw new NotFoundException('Document not found');
    }
    const updated = {
      ...document,
      ...partial,
    };

    this.items.set(documentId, updated);

    return updated;
  }

  delete(workspaceId: string, documentId: string) {
    const document = this.items.get(documentId);

    if (!document || document.workspaceId !== workspaceId) {
      throw new NotFoundException('Document not found');
    }

    this.items.delete(documentId);
  }
}
