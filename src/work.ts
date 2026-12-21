import { deliver } from './delivery.js';
import { Injectable } from '@nestjs/common';
import { db } from './db.js';
import { readText } from './objects.js';

export async function ingest(only?: string, read = readText) {
  const job = (
    await db.query(
      `UPDATE documents SET status='PROCESSING',attempts=attempts+1,
 due=now()+interval '1 minute',updated=now() WHERE id=(
 SELECT id FROM documents WHERE status IN ('QUEUED','PROCESSING') AND due<=now()
 AND ($1::text IS NULL OR id=$1) ORDER BY due LIMIT 1 FOR UPDATE SKIP LOCKED)
 RETURNING id,object_key,attempts`,
      [only],
    )
  ).rows[0];
  if (!job) return false;
  let content: string | null = null;
  try {
    if (job.attempts <= 3) content = await read(job.object_key);
  } catch {
    console.warn(
      JSON.stringify({
        event: 'read_failed',
        id: job.id,
        attempt: job.attempts,
      }),
    );
  }
  const state =
    content !== null ? 'INDEXED' : job.attempts >= 3 ? 'FAILED' : 'QUEUED';
  await db.query(
    `UPDATE documents SET content=$3,status=$4,updated=now(),
 due=now()+interval '1 second'*power(2,attempts) WHERE id=$1 AND attempts=$2 AND status='PROCESSING'`,
    [job.id, job.attempts, content, state],
  );
  return true;
}
@Injectable()
export class Worker {
  private timer?: NodeJS.Timeout;
  private pending?: Promise<void>;
  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => {
      if (!this.pending)
        this.pending = this.tick().finally(() => {
          this.pending = undefined;
        });
    }, 1000);
  }
  async tick() {
    try {
      await ingest();
      await deliver();
    } catch {
      console.error(JSON.stringify({ event: 'worker_error' }));
    }
  }
  async beforeApplicationShutdown() {
    clearInterval(this.timer);
    await this.pending;
  }
}
