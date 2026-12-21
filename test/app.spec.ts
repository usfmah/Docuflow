import { NestFactory } from '@nestjs/core'
import request from 'supertest'
import { AppModule } from '../dist/app.module.js'

const app = await NestFactory.create(AppModule, {logger:false})
await app.init()
afterAll(()=>app.close())
const api=request(app.getHttpServer())
it('reports liveness',async()=>{
 await api.get('/health').expect(200).expect(({body})=>expect(body.status).toBe('ok'))
})
