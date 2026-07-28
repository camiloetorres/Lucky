import path from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthController } from './health/health.controller';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // El .env vive en la raíz del monorepo, compartido con Prisma y la web.
      envFilePath: path.join(__dirname, '..', '..', '..', '.env'),
    }),
    PrismaModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
