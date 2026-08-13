import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }),
  );

  // Cloud Run le da a cada servicio dos URLs equivalentes -- la basada en
  // hash (…-74xrcyqlzq-uc.a.run.app) y la basada en el número de proyecto
  // (…-1053792232984.us-central1.run.app) -- y ambas responden igual, así
  // que cualquiera puede terminar siendo la que el navegador tiene abierta.
  // Antes solo se permitía una vía `WEB_ORIGIN`, y la otra caía por CORS con
  // credenciales perfectamente válidas. Se permiten las dos siempre, más lo
  // que diga `WEB_ORIGIN` (para un dominio propio el día que exista uno).
  const webOrigins = [
    process.env.WEB_ORIGIN,
    'http://localhost:3000',
    'https://lucky-web-74xrcyqlzq-uc.a.run.app',
    'https://lucky-web-1053792232984.us-central1.run.app',
  ].filter((origin): origin is string => Boolean(origin));
  app.enableCors({ origin: webOrigins, credentials: true });

  const port = Number(process.env.API_PORT ?? 3001);
  await app.listen(port);
  console.log(`🐕  Lucky API escuchando en http://localhost:${port}`);
}

void bootstrap();
