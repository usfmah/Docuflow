import { createHmac } from 'node:crypto';
import { db } from './db.js';
export async function deliver(send = fetch) {
  const { HOOK_WORKSPACE, HOOK_URL, HOOK_SECRET } = process.env;
  if (!HOOK_WORKSPACE || !HOOK_URL || !HOOK_SECRET) return;
  if (new URL(HOOK_URL).protocol !== 'https:' || HOOK_SECRET.length < 32)
    throw Error('Invalid hook configuration');
  const event = (
    await db.query(
      `UPDATE deliveries SET attempts=attempts+1,due=now()+interval '1 second'*power(2,attempts+3)
 WHERE id=(SELECT id FROM deliveries WHERE workspace=$1 AND sent IS NULL AND attempts<5 AND due<=now()
 ORDER BY due LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING id,workspace,document`,
      [HOOK_WORKSPACE],
    )
  ).rows[0];
  if (!event) return;
  const body = JSON.stringify({ ...event, type: 'document.indexed' });
  const signature = createHmac('sha256', HOOK_SECRET)
    .update(body)
    .digest('hex');
  const response = await send(HOOK_URL, {
    body,
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(4000),
    headers: { 'Content-Type': 'application/json', 'X-Signature': signature },
  });
  await response.body?.cancel();
  if (response.ok)
    await db.query('UPDATE deliveries SET sent=now() WHERE id=$1', [event.id]);
}
