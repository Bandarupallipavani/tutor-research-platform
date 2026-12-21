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

The seed is safe to re-run: it upserts, keeps the default simulated-student profiles in sync with
`src/server/services/students/prompts.ts`, and rebalances concept-test answer positions on databases seeded before
that fix (bumping those questions' version — see EXPERIMENT_METHODOLOGY.md). On an existing database, run
`npm run db:migrate` and then `npm run db:seed` after pulling these changes.

After seeding, everyone who registers is a **student**. Sign in as the seeded admin and promote researchers or teacher
reviewers in **Settings → Users & roles**.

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
OPENAI_API_KEY           optional — unset means every OPENAI ModelConfiguration falls back to the MOCK provider;
                          when set, also enables server-side voice for the student app's Listen buttons
GOOGLE_GEMINI_API_KEY    optional — same fallback behavior for GEMINI
GROQ_API_KEY             optional — same fallback behavior for GROQ
OPENAI_TTS_MODEL         optional, default gpt-4o-mini-tts — server-side text-to-speech model (only used with OPENAI_API_KEY)
OPENAI_TTS_VOICE         optional, default coral — server-side voice
LLM_FORCE_MOCK           "true" forces every LLM call through MockProvider regardless of keys present (used for
                          deterministic tests); it also turns server voice off
NODE_ENV                 development | production
```

Without `OPENAI_API_KEY`, students still get voice-out: the browser's built-in speech synthesis reads summaries
aloud, and summaries come from a deterministic extractive fallback instead of a model.

The seeded admin account is `admin@tutor-research.local`. In development its password is `ChangeMe123!` unless
`ADMIN_PASSWORD` is set; in production `ADMIN_PASSWORD` is required (see `prisma/seed.ts`). Change it later in **Settings →
Password**.

## Railway (hosted demo)

The app needs an always-on server: experiment batches keep running in the background after
`POST /api/experiments/[id]/run` returns, so serverless hosts that stop a function after its response (Vercel, Netlify)
would leave runs stuck. GitHub Pages can't run it at all, because it serves only static files. Railway runs the
repo's `Dockerfile` as a long-lived container, and `railway.json` tells it to.

Every container start runs `scripts/start.sh`: `prisma migrate deploy`, then the seed, then the server. The seed is
idempotent, so redeploys never duplicate content or reset passwords.

### First deploy

1. **Create the project:** railway.com → **New Project** → **Deploy from GitHub repo** → pick this repository.
2. **Add the database:** in the project, **+ New** → **Database** → **PostgreSQL**.
3. **Set variables** on the app service (**Variables** tab):

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (a reference to the database service) |
   | `AUTH_SECRET` | a new long random string, e.g. the output of `openssl rand -hex 32`. Don't reuse your local one. |
   | `ADMIN_PASSWORD` | a strong password for `admin@tutor-research.local`. Required: the first deploy fails without it. |
   | `DEMO_PASSWORD` | optional; creates the three demo accounts below |
   | `SIGNUP_CODE` | recommended; only people who know this code can register. Without it, anyone can. |
   | `STUDENT_DAILY_AI_LIMIT` | optional; tutor messages per student per day (default 50, resets at midnight UTC). Staff aren't limited. |
   | `GROQ_API_KEY` / `OPENAI_API_KEY` / `GOOGLE_GEMINI_API_KEY` | optional; without them the tutor uses mock responses |

4. **Deploy.** Watch the deploy logs for `Seed complete.`, then for the Next.js server starting.
5. **Generate a temporary URL** (**Settings → Networking → Generate Domain**) and sign in once to check.

### Custom domain (`demo.<your-domain>`)

1. App service → **Settings → Networking → Custom Domain** → enter `demo.<your-domain>`.
2. Railway shows a **CNAME** record (and sometimes a TXT record for verification). Add the record(s) at your domain's
   DNS provider: host `demo`, value as shown.
3. When the DNS record takes effect, Railway issues the HTTPS certificate automatically. If your DNS is on Cloudflare,
   set the record to **DNS only** (grey cloud) until the certificate is issued.

### What data the deployed database holds

A new Railway database contains only what the seed adds:

- reference content: 3 tutor agents, 3 simulated-student profiles, 4 model configurations, 20 lessons and 20 quiz
  questions;
- the admin account;
- with `DEMO_PASSWORD` set, three demo accounts:

  | Account | Role | Lands on |
  |---|---|---|
  | `student@demo.tutor-research.local` | Student | `/learn` |
  | `researcher@demo.tutor-research.local` | Researcher | `/dashboard` |
  | `teacher@demo.tutor-research.local` | Teacher (with linked reviewer record) | teacher validation |

No experiments, conversations, chats or quiz attempts are created, and nothing from a local database is uploaded.
Dashboards start empty and fill as the demo is used. To start over before a demo, delete and re-add the Postgres
service (or drop its tables) and redeploy.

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
  (export them, or add a top-level `env_file:` if preferred), published on host port `${APP_PORT:-3000}`.
  `OPENAI_TTS_MODEL`/`OPENAI_TTS_VOICE` are **not** passed through by the current compose file, so in Docker the
  server voice uses the code defaults (`gpt-4o-mini-tts`, `coral`) — add them to the `app` service's `environment:` to
  change them.

> If port `3000` is taken on the deploy host, set `APP_PORT` (e.g. `APP_PORT=33001 docker compose up -d`). If `55432`
> is taken, edit the `db` service's `ports:` mapping; nothing else changes since the `app`→`db` connection uses the
> Docker network, not the host port.

### Dockerfile (multi-stage)

1. **`deps`** — `npm ci` against `package.json`/`package-lock.json` only, for layer caching.
2. **`builder`** — copies the full source, runs `npx prisma generate` (the Prisma client must be generated against
   the schema before `next build`, since server code imports `@prisma/client`), then `npm run build`.
3. **`runner`** — copies `.next/standalone` + `.next/static` + `public`, plus the full `node_modules` (for the Prisma
   CLI and `tsx`), `prisma/`, `src/` and `scripts/` so the container can migrate and seed its own database. Runs as a
   non-root `nextjs` user, with `HOSTNAME=0.0.0.0` so the server listens on all interfaces, and
   `CMD ["sh", "scripts/start.sh"]`.

`next.config.ts`'s `output: "standalone"` makes `next build` emit a self-contained `server.js`. `.dockerignore` keeps
the host's `node_modules`, `.next` and `.env` files out of the build context.

### Migrations and seeding

`scripts/start.sh` runs `prisma migrate deploy` and the seed on every container start, then starts the server.
Both are safe to repeat. In production (`NODE_ENV=production`, which the image sets) the seed refuses to create the
admin account unless `ADMIN_PASSWORD` is set, so export it before the first `docker compose up`. Set
`SKIP_DB_SETUP=true` to start the server without touching the database.

## Environment-based configuration

All configuration is environment-variable-driven (`.env` locally, container env in Docker/CI) — no secrets are
hardcoded, and `.env*` is git-ignored except `.env.example`. Provider API keys are only ever read server-side —
`src/lib/ai/client.ts` (`buildProvider`), `src/lib/ai/tts.ts` (server voice), `src/server/services/models/default-model.ts`
(which provider the student chat uses), the orchestrator's mock-fallback warning, and the admin Settings page, which
shows only *whether* each key is configured — and are never sent to the browser.

## Troubleshooting

**Every page keeps reloading in `npm run dev`.** Don't set `devIndicators: false` in `next.config.ts`. In Next.js
16.4.6 it makes the dev server send a "reload page" message after every rebuild, so each page reloads continuously
(~40 times a second) — forms can't be filled and Playwright tests fail with redirects back to `/register`. It was added
here once to hide the dev badge and has been removed.

**The small round "N" badge in the corner.** That's the Next.js development-tools indicator. It only appears under
`npm run dev`, never in a production build or the Docker image. To hide it during development, click it and use
**Preferences** in its menu — not the `devIndicators` setting above.

**Sign-up says "Too many requests".** Registration is limited to 5 per minute per IP (login: 10/minute; tutor chat
messages: 20/minute per user). The limiter is in memory, so it resets after a minute or when the server restarts.
