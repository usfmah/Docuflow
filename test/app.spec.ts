import { configure } from '../dist/runtime.js';
import { NestFactory } from '@nestjs/core';
import request from 'supertest';
import { AppModule } from '../dist/app.module.js';

const app = await NestFactory.create(AppModule, { logger: false });
configure(app);
await app.init();
afterAll(() => app.close());
const raw = request(app.getHttpServer());
const api = request.agent(app.getHttpServer());
const { provision } = await import('../dist/identity.js');
async function session(role: string) {
  const login = crypto.randomUUID(),
    password = crypto.randomUUID();
  await provision(login, password, 'acme', role);
  const { body } = await raw
    .post('/sessions')
    .send({ login, password })
    .expect(201);
  return 'Bearer ' + body.token;
}
const auth = await session('writer');
api.set('Authorization', auth);

it('reports liveness', async () => {
  await api
    .get('/health')
    .expect(200)
    .expect(({ body }) => expect(body.status).toBe('ok'));
});
const base = '/api/v1/workspaces/';
const path = base + 'acme/documents';
const input = { title: crypto.randomUUID(), mimeType: 'text/plain' };
it('checks input, workspace scope, pages and private revalidation', async () => {
  await api
    .post(path)
    .send({ ...input, title: 2 })
    .expect(400);
  const { body } = await api.post(path).send(input).expect(201);
  await api
    .patch(path + '/' + body.id)
    .send({ title: 'x', workspaceId: 'other' })
    .expect(400);
  await api.get(base + 'other/documents/' + body.id).expect(403);
  await api.get(path + '?limit=1.1').expect(400);
  const page = await api.get(path + '?limit=1').expect(200);
  expect(page.body.data[0].id).toBe(body.id);
  await api
    .get(path + '?limit=1')
    .set('If-None-Match', page.headers.etag)
    .expect(304);
  await api.delete(path + '/' + body.id).expect(204);
});
it('serializes competing names', async () => {
  const data = { ...input, title: crypto.randomUUID() };
  const results = await Promise.all([
    api.post(path).send(data),
    api.post(path).send(data),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
});
it('rejects unauthenticated access, reader writes and revoked tokens', async () => {
  await raw.get(path).expect(401);
  const token = await session('reader');
  await raw.get(path).set('Authorization', token).expect(200);
  await raw.post(path).set('Authorization', token).send(input).expect(403);
  await raw.delete('/sessions').set('Authorization', token).expect(204);
  await raw.get(path).set('Authorization', token).expect(403);
});
it('checks stored bytes, duplicate uploads and tenant downloads', async () => {
  await (await import('../dist/objects.js')).localBucket();
  const { body } = await api.post(path).send(input).expect(201);
  const url = path + '/' + body.id;
  await api
    .put(url + '/content')
    .send({ text: '' })
    .expect(400);
  const text = 'brass lantern';
  await api
    .put(url + '/content')
    .send({ text })
    .expect(200);
  await api
    .put(url + '/content')
    .send({ text })
    .expect(200);
  await api
    .put(url + '/content')
    .send({ text: 'changed' })
    .expect(409);
  await api.get(url.replace('acme', 'other') + '/download').expect(403);
  const file = await api.get(url + '/download').expect(200);
  expect(await (await fetch(file.body.url)).text()).toBe(text);

  const { ingest } = await import('../dist/work.js');
  const { db } = await import('../dist/db.js');
  await ingest(body.id, async () => {
    throw Error('transient');
  });
  expect((await api.get(url)).body.status).toBe('QUEUED');
  await db.query('UPDATE documents SET due=now() WHERE id=$1', [body.id]);
  expect(
    (await Promise.all([ingest(body.id), ingest(body.id)])).sort(),
  ).toEqual([false, true]);
  expect((await api.get(url)).body.status).toBe('INDEXED');
  await api
    .put(url + '/content')
    .send({ text })
    .expect(200);
  expect(await ingest(body.id)).toBe(false);
});
it('finds indexed words and reuses only authorized counts', async () => {
  const scope = base + 'acme/';
  const matches = await api.get(scope + 'search?q=lantern').expect(200);
  expect(
    matches.body.some((d: { title: string }) => d.title === input.title),
  ).toBe(true);
  await api.get(base + 'other/search?q=lantern').expect(403);
  await api.get(scope + 'counts').expect(200);
  expect((await api.get(scope + 'counts')).body.source).toBe('cache');
  await api.get(base + 'other/counts').expect(403);
});
it('correlates probes', async () => {
  const r = await api.get('/health/ready').expect(200);
  expect(r.headers['x-request-id']).toBeTruthy();
  expect(r.body.requests).toBeGreaterThan(0);
});
it('retries the same signed event with a stable id', async () => {
  const { deliver } = await import('../dist/delivery.js');
  const { db } = await import('../dist/db.js');
  const { createHmac } = await import('node:crypto');
  const key = crypto.randomUUID();
  vi.stubEnv('HOOK_WORKSPACE', 'acme');
  vi.stubEnv('HOOK_URL', 'https://example.invalid/');
  vi.stubEnv('HOOK_SECRET', key);
  const bodies: string[] = [];
  const send = async (_: unknown, init?: RequestInit) => {
    const body = String(init?.body);
    expect(new Headers(init?.headers).get('X-Signature')).toBe(
      createHmac('sha256', key).update(body).digest('hex'),
    );
    bodies.push(body);
    return new Response(null, { status: bodies.length === 1 ? 503 : 204 });
  };
  await deliver(send);
  await db.query(
    "UPDATE deliveries SET due=now()-interval '1 day' WHERE id=$1",
    [JSON.parse(bodies[0]).id],
  );
  await deliver(send);
  expect(bodies[1]).toBe(bodies[0]);
  vi.unstubAllEnvs();
});
it('streams the current status', async () => {
  await app.listen(0, '127.0.0.1');
  const doc = (await api.get(path)).body.data[0];
  const res = await fetch(
    (await app.getUrl()) + path + '/' + doc.id + '/events',
    { headers: { Authorization: auth }, signal: AbortSignal.timeout(4000) },
  );
  expect(res.status).toBe(200);
  const reader = res.body!.getReader();
  let chunk = '';
  while (!chunk.includes('status')) {
    const next = await reader.read();
    if (next.done) break;
    chunk += new TextDecoder().decode(next.value);
  }
  await reader.cancel();
  expect(chunk).toContain(doc.status);
});
