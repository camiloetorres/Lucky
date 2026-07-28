import path from 'node:path';
import { config as loadEnv } from 'dotenv';
import { defineConfig } from 'prisma/config';

// prisma.config.ts desactiva la carga automática de .env, hay que hacerla a mano.
// El .env vive en la raíz del monorepo, compartido por todos los paquetes.
loadEnv({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });

export default defineConfig({
  schema: path.join('prisma', 'schema.prisma'),
  migrations: {
    seed: 'tsx prisma/seed.ts',
  },
});
