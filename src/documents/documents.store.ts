import { Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { NotFoundException } from "@nestjs/common";

export interface DocumentRecord {
  id: string;
  title: string;
  mimeType: string;
  status: "PENDING_UPLOAD" | "QUEUED" | "PROCESSING" | "INDEXED" | "FAILED";
  updatedAt: string;
}

@Injectable()
export class DocumentsStore {
  private readonly items = new Map<string, DocumentRecord>();

  constructor() {
    const seed: DocumentRecord[] = [
      {
        id: "doc_msa_2026",
        title: "Master Services Agreement.pdf",
        mimeType: "application/pdf",
        status: "INDEXED",
        updatedAt: "2026-01-15T10:00:00.000Z",
      },
      {
        id: "doc_vendor_nda",
        title: "Vendor Mutual NDA.pdf",
        mimeType: "application/pdf",
        status: "PENDING_UPLOAD",
        updatedAt: "2026-01-16T14:30:00.000Z",
      },
    ];
    for (const doc of seed) this.items.set(doc.id, doc);
  }

  findAll(): DocumentRecord[] {
    return Array.from(this.items.values());
  }

  findById(id: string): DocumentRecord | undefined {
    return this.items.get(id);
  }

  hasTitle(title: string): boolean {
    const target = title.trim().toLocaleLowerCase();
    return this.findAll().some((d) => d.title.toLocaleLowerCase() === target);
  }

  create(title: string, mimeType: string): DocumentRecord {
    const doc: DocumentRecord = {
      id: `doc_${randomUUID().slice(0, 8)}`,
      title: title.trim(),
      mimeType: mimeType.trim(),
      status: "PENDING_UPLOAD",
      updatedAt: new Date().toISOString(),
    };

    this.items.set(doc.id, doc);

    return doc;
  }

  update(
    id: string,
    partial: Partial<Omit<DocumentRecord, "id">>,
  ): DocumentRecord {
    const document = this.items.get(id);

    if (!document) {
      throw new NotFoundException("Document not found");
    }
    const updated = {
      ...document,
      ...partial,
    };

    this.items.set(id, updated);

    return updated;
  }

  delete(id: string) {
    const document = this.items.get(id);

    if (!document) {
      throw new NotFoundException("Document not found");
    }

    this.items.delete(id);
  }
}
