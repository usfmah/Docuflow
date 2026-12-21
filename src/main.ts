import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from "./app.module.js";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  
  app.disable('x-powered-by');

  app.enableCors({
    origin: true, 
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept', 'If-None-Match'],
    exposedHeaders: ['ETag, Location'],
    maxAge: 0
  });
  
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`DocuFlow is running at http://localhost:${port}`);
}
await bootstrap();
