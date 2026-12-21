import { configure } from './runtime.js';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  configure(app);

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port, process.env.BIND ?? '127.0.0.1');
  console.log(`DocuFlow is running at http://localhost:${port}`);
}
await bootstrap();
