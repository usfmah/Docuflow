import { NestFactory } from '@nestjs/core';
import request from 'supertest';
import { AppModule } from '../dist/app.module.js';

const app = await NestFactory.create(AppModule, { logger: false });
await app.init();
afterAll(() => app.close());
const api = request(app.getHttpServer());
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
  await api.get(base + 'other/documents/' + body.id).expect(404);
  await api.get(path + '?limit=1.1').expect(400);
  const page = await api.get(path + '?limit=1').expect(200);
  expect(page.body.data[0].id).toBe(body.id);
  await api
    .get(path + '?limit=1')
    .set('If-None-Match', page.headers.etag)
    .expect(304);
  await api.delete(path + '/' + body.id).expect(204);
});
it('serializes competing names',async()=>{
 const data={...input,title:crypto.randomUUID()}
 const results=await Promise.all([api.post(path).send(data),api.post(path).send(data)])
 expect(results.map(r=>r.status).sort()).toEqual([201,409])
})
