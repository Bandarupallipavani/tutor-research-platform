# Deployment

## Local development

```bash
npm install
docker compose up -d db          # Postgres only — the `db` service in docker-compose.yml
cp .env.example .env              # edit DATABASE_URL / AUTH_SECRET at minimum
npm run db:migrate                # prisma migrate dev — applies prisma/migrations, prompts for a name on schema changes
npm run db:seed                   # tsx prisma/seed.ts — tutor agents, student profiles, model configs, 20 learning modules, 20 assessment questions, seeded admin user
npm run dev                       # next dev — picks the next free port automatically if 3000 is taken
```

Other useful local commands:

```bash
npm run db:studio      # prisma studio — browse/edit data in a local GUI
npm run lint           # eslint
npx tsc --noEmit        # typecheck without emitting
```

`.env.example` documents every variable:

```
DATABASE_URL            postgresql://tutor:tutor@localhost:55432/tutor_research?schema=public
                         (port 55432 because this project's compose file maps the db container there —
                          adjust if 5432 is free on your machine, or if 55432 collides with something else)
AUTH_SECRET              long random string — signs the session JWT; required (createSessionToken throws without it)
AUTH_URL                 http://localhost:3000 (informational; not read by current code, reserved for future use)
OPENAI_API_KEY           optional — unset means every OPENAI ModelConfiguration falls back to the MOCK provider
GOOGLE_GEMINI_API_KEY    optional — same fallback behavior for GEMINI
GROQ_API_KEY             optional — same fallback behavior for GROQ
LLM_FORCE_MOCK           "true" forces every LLM call through MockProvider regardless of keys present (used for deterministic tests)
NODE_ENV                 development | production
```

The seeded admin account is `admin@tutor-research.local` / `ChangeMe123!` (see `prisma/seed.ts`) — rotate this
password immediately in any shared environment; there is currently no forced-password-change flow.

## Docker (production-style)

```bash
docker compose up -d db --build   # or: docker compose up --build   (brings up db + app together)
```

`docker-compose.yml` provisions two services:

- **`db`** — `postgres:16-alpine`, credentials `tutor`/`tutor`/`tutor_research`, host port `55432` (container port
  stays `5432`), a named volume `db_data` for persistence, and a `pg_isready` healthcheck the `app` service's
  `depends_on: condition: service_healthy` waits on before starting.
- **`app`** — built from the repo's `Dockerfile`, connects to `db` over the Docker network
  (`postgresql://tutor:tutor@db:5432/...` — note: **not** `localhost:55432`, that mapping is host-only), reads
  `AUTH_SECRET`/`OPENAI_API_KEY`/`GOOGLE_GEMINI_API_KEY`/`GROQ_API_KEY`/`LLM_FORCE_MOCK` from the host environment
  (export them, or add a top-level `env_file:` if preferred), published on host port `3000`.

> If port `3000` or `55432` is already in use on the deploy host (as happened in this project's own dev
> environment — see IMPLEMENTATION_PLAN.md), edit the `ports:` mappings in `docker-compose.yml` before bringing the
> stack up; nothing else needs to change since the `app`→`db` connection uses the Docker network, not the host port.

### Dockerfile (multi-stage)

1. **`deps`** — `npm ci` against `package.json`/`package-lock.json` only, for layer caching.
2. **`builder`** — copies the full source, runs `npx prisma generate` (the Prisma client must be generated against
   the schema before `next build`, since server code imports `@prisma/client`), then `npm run build`.
3. **`runner`** — copies only `.next/standalone` + `.next/static` + `public` + the generated Prisma client
   (`node_modules/.prisma`) + `prisma/` (for `prisma migrate deploy` if run inside the container), runs as a
   non-root `nextjs` user, `CMD ["node", "server.js"]`.

This relies on `next.config.ts`'s `output: "standalone"`, which makes `next build` emit a self-contained
`server.js` with only the dependencies actually used — the runner stage never needs a full `npm install`.

### Running migrations against a Dockerized Postgres

The `app` image doesn't run migrations automatically on start. Either run them from the host against the exposed
port before/after bringing `app` up:

```bash
DATABASE_URL=postgresql://tutor:tutor@localhost:55432/tutor_research?schema=public npx prisma migrate deploy
DATABASE_URL=postgresql://tutor:tutor@localhost:55432/tutor_research?schema=public npx tsx prisma/seed.ts
```

or `docker compose exec app npx prisma migrate deploy` once the `app` container is up (it has `prisma/` and the
generated client, and reaches `db` by service name on the Docker network).

## Environment-based configuration

All configuration is environment-variable-driven (`.env` locally, container env in Docker/CI) — no secrets are
hardcoded, and `.env*` is git-ignored (`.gitignore`). Provider API keys are read only in
`src/lib/ai/client.ts`'s `buildProvider()`, server-side, and are never sent to the client.
