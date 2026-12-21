import { Pool } from 'pg';
import { Injectable } from '@nestjs/common';
if (!process.env.DATABASE_URL) throw Error('Missing DATABASE_URL');
export const db = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  connectionTimeoutMillis: 2000,
  statement_timeout: 5000,
});
@Injectable()
export class Database {
  async onApplicationShutdown() {
    await db.end();
  }
}
