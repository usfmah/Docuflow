import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { db } from '../db.js';
export interface DocumentRecord {
  id: string;
  workspaceId: string;
  title: string;
  updatedAt: string;
  mimeType: string;
  status: 'PENDING_UPLOAD' | 'QUEUED' | 'PROCESSING' | 'INDEXED' | 'FAILED';
}
const fields = `id,workspace as "workspaceId",title,updated as "updatedAt",status,'text/plain' as "mimeType"`;
@Injectable()
export class DocumentsStore {
  async listByWorkspace(
    w: string,
    o: { limit: number; offset: number; status?: string },
  ) {
    const result = await db.query(
      `WITH filtered AS (SELECT ${fields} FROM documents WHERE workspace=$1 AND ($2::text IS NULL OR status=$2))
 SELECT (SELECT count(*)::int FROM filtered) total,
 ARRAY(SELECT row_to_json(f) FROM filtered f ORDER BY "updatedAt" DESC,id LIMIT $3 OFFSET $4) items`,
      [w, o.status, o.limit, o.offset],
    );
    return result.rows[0];
  }
  async findOne(w: string, id: string) {
    return (
      await db.query(
        'SELECT ' + fields + ' FROM documents WHERE workspace=$1 AND id=$2',
        [w, id],
      )
    ).rows[0];
  }
  private async write(sql: string, args: string[]) {
    try {
      const result = await db.query(sql + ' RETURNING ' + fields, args);
      if (!result.rowCount) throw new NotFoundException();
      return result.rows[0];
    } catch (e) {
      if ((e as { code?: string }).code === '23505')
        throw new ConflictException();
      throw e;
    }
  }
  create(w: string, title: string) {
    return this.write(
      'INSERT INTO documents(workspace,title,id) VALUES($1,$2,$3)',
      [w, title, 'doc_' + randomUUID()],
    );
  }
  update(w: string, id: string, title: string) {
    return this.write(
      'UPDATE documents SET title=$3,updated=now() WHERE workspace=$1 AND id=$2',
      [w, id, title],
    );
  }
  delete(w: string, id: string) {
    return this.write('DELETE FROM documents WHERE workspace=$1 AND id=$2', [
      w,
      id,
    ]);
  }
}
