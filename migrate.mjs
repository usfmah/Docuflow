import { Client } from 'pg';
import { readdir, readFile } from 'node:fs/promises';
const db = new Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
  await db.query('BEGIN');
  await db.query('SELECT pg_advisory_xact_lock(84210)');
  await db.query(
    'CREATE TABLE IF NOT EXISTS migrations(name text PRIMARY KEY)',
  );
  for (const name of (await readdir('migrations'))
    .filter((n) => n.endsWith('.sql'))
    .sort()) {
    const done = await db.query(
      'INSERT INTO migrations VALUES($1) ON CONFLICT DO NOTHING',
      [name],
    );
    if (done.rowCount)
      await db.query(await readFile('migrations/' + name, 'utf8'));
  }
  await db.query('COMMIT');
} finally {
  await db.end();
}
