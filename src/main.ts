import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from "./app.module.js";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  
  app.disable('x-powered-by');

  
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port, "127.0.0.1");
  console.log(`DocuFlow is running at http://localhost:${port}`);
}
await bootstrap();
