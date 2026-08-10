# Lucky 🐦

Plataforma para aprender inglés diseñada exclusivamente para hispanohablantes.
Web primero, Android después.

El diferenciador no es el contenido: es el tutor IA con personalidad elegible,
la práctica real de speaking, y que todo está pensado para el hispanohablante
(explicaciones en español, falsos amigos, errores típicos de nuestra gramática).

📄 **Empieza por [`docs/ROBIN-CONTEXT.md`](docs/ROBIN-CONTEXT.md)** — es el
documento de traspaso con las decisiones ya tomadas.

## Estructura

```
apps/
  api/          NestJS — backend
  web/          Next.js 15 + Tailwind — web
packages/
  database/     Prisma: schema (9 módulos) y seed
  placement/    Motor del test adaptativo (IRT / Rasch), 57 tests
docs/
  ROBIN-CONTEXT.md       contexto y decisiones del proyecto
  flujo-onboarding.md    las 10 pantallas, endpoints, algoritmo
  motor-nivelacion.md    cómo funciona el test adaptativo
  original-pdfs/         los PDF originales, como respaldo
```

## Arrancar

Requisitos: Node 22+, pnpm 10 (`corepack enable`), Docker.

```bash
cp .env.example .env
pnpm install
pnpm db:up        # Postgres 17 + Redis 7 en Docker
pnpm db:migrate   # crea las tablas
pnpm db:seed      # 14 intereses, 5 tutores, 16 preguntas, curso A1
```

Y luego, en dos terminales:

```bash
pnpm dev:api      # http://localhost:3001
pnpm dev:web      # http://localhost:3000
```

Verificar que todo está vivo:

```bash
curl http://localhost:3001/health
# {"status":"ok","database":"connected","seed":{"interests":14,...}}
```

> ⚠️ El Postgres del contenedor escucha en el puerto **55433** del host, no en
> el 5432: esta máquina ya tiene un PostgreSQL 18 nativo ocupándolo, y el
> 55432 lo tenía tomado el postgres de otro proyecto local.

## Comandos

| Comando            | Qué hace                                   |
| ------------------ | ------------------------------------------ |
| `pnpm test`        | Tests de todos los paquetes                |
| `pnpm typecheck`   | TypeScript en todo el monorepo             |
| `pnpm db:studio`   | Prisma Studio para ver/editar datos        |
| `pnpm db:reset`    | Borra la base, migra y siembra de cero     |
| `pnpm db:down`     | Apaga los contenedores                     |

## Estado

Hecho:

- Monorepo pnpm con las cuatro piezas
- `schema.prisma` completo — 9 módulos, migración aplicada
- Seed idempotente con los datos de arranque
- Motor del test adaptativo con 57 tests en verde
- API con `/health` conectada a la base; web con la pantalla [0]

Siguiente:

- Endpoints de onboarding y placement en NestJS (ya listados en
  `docs/flujo-onboarding.md`)
- Las 10 pantallas del onboarding en la web
- Ampliar el banco de preguntas de 16 a ~150
- Decidir los umbrales de parada del test — ver
  [`docs/motor-nivelacion.md`](docs/motor-nivelacion.md)
