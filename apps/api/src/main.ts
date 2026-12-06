import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });

  app.setGlobalPrefix('api');
  // NOT: whitelist kapalı — DTO'ların bir kısmında class-validator decorator yok,
  // whitelist açık olsa decorator'sız alanları (accountId vb.) body'den silerdi.
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: false, transform: true, forbidNonWhitelisted: false }),
  );
  app.enableCors({
    origin: [process.env.WEB_URL ?? 'http://localhost:3100'],
    credentials: true,
  });

  const port = Number(process.env.API_PORT ?? 4100);
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`🚀 reklamci API çalışıyor: http://localhost:${port}/api`);
}
bootstrap();
