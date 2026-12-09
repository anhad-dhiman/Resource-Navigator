# Resource Navigator: backend

JSON API for the Community Resource Navigator: database-first, AI-assisted search for the public,
and the staff review workflow for the admin portal. The React frontend is in
[`../frontend`](../frontend/README.md).

- `server/`: Express API ([API reference](docs/api.md), [database schema](docs/schema.md))
- `docs/`: API and schema documentation

## Run locally

Requires Node.js 20+ and PostgreSQL 14+.

```bash
cd server
npm install
cp .env.example .env          # Windows: copy .env.example .env
npm run db:migrate            # apply any migrations not yet applied
npm run db:seed               # load the verified records
npm run admin:create -- --username yourname --role administrator
npm run dev                   # http://localhost:3000
```

`admin:create` asks for a password (at least 12 characters) twice; it isn't shown as you type.
Without `--role administrator` the account is a moderator.

Try it:

```bash
curl http://localhost:3000/health
curl -X POST http://localhost:3000/api/search \
  -H 'Content-Type: application/json' \
  -d '{"query": "I cant pay rent and Im running low on food", "city": "Vancouver"}'
```

## Configuration

Settings live in `server/.env` locally and in Railway's variables in production.

| Variable                         | Purpose                                                                |
| -------------------------------- | ---------------------------------------------------------------------- |
| `DATABASE_URL`                   | PostgreSQL connection string                                           |
| `DATABASE_SSL`                   | `true` for Supabase or any hosted database                             |
| `JWT_SECRET`                     | Signs admin sessions; at least 32 characters, or admin routes stay off |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Primary AI provider (default model `gemini-3.5-flash-lite`)            |
| `GROQ_API_KEY`, `GROQ_MODEL`     | Backup AI provider (default model `openai/gpt-oss-20b`)                |
| `AI_TIMEOUT_MS`                  | Time limit per AI call (default 4000; production uses 8000)            |
| `PROXY_SECRET`                   | Shared with Vercel; when set, `/api` requests without it get 403       |
| `CLIENT_IP_HEADER`               | Header the visitor IP is read from (default `x-vercel-forwarded-for`)  |
| `CORS_ORIGINS`                   | Comma-separated allowed frontend origins                               |
| `NODE_ENV`                       | `production` on Railway                                                |

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

With no AI keys, search still works using PostgreSQL full-text search, without a summary. The
server logs the AI providers in use when it starts. On Gemini's free tier, Google may use what
you send to improve its products, so use the paid tier before real users.

## Scripts

| Command                                | What it does                                                            |
| -------------------------------------- | ----------------------------------------------------------------------- |
| `npm run dev`                          | Start with auto-restart on file changes                                 |
| `npm start`                            | Start without auto-restart (production)                                 |
| `npm run db:migrate`                   | Apply new files in `src/db/migrations`, recorded in `schema_migrations` |
| `npm run db:seed`                      | Replace all listings with `src/db/seeds/resources.json`                 |
| `npm run admin:create`                 | Create a staff account                                                  |
| `npm test`                             | API and unit tests                                                      |
| `npm run lint`, `npm run format:check` | ESLint and Prettier                                                     |

**Seeding is refused once staff have recorded any review**, because it would erase their work.
Add new listings through the admin portal (**Add listing**) instead. `npm run db:seed -- --force`
overrides this; use it only on a local database you are happy to wipe.

To regenerate the seed file from the team spreadsheet:
`python scripts/convert_spreadsheet.py Data.xlsx src/db/seeds/resources.json`.

## Migrations

| File                           | Adds                                                               |
| ------------------------------ | ------------------------------------------------------------------ |
| `001_init.sql`                 | Tables, enums, indexes and the `public_resources` view             |
| `002_lock_down_public_api.sql` | Row-level security, so Supabase's public API can't read the tables |
| `003_review_checklist.sql`     | `checklist` column on `resource_reviews`                           |

Run `npm run db:migrate` against every database (local and Supabase) after pulling a new migration.

## API overview

Full request and response examples are in [docs/api.md](docs/api.md).

| Endpoint                                                                       | Access                                      |
| ------------------------------------------------------------------------------ | ------------------------------------------- |
| `POST /api/search`, `POST /api/search/summary`                                 | Public (30 searches per minute per visitor) |
| `GET /api/resources`, `GET /api/resources/:id`                                 | Public                                      |
| `GET /api/cities`, `GET /api/service-types`, `GET /api/client-ip`              | Public                                      |
| `GET /health`                                                                  | Public, no proxy secret needed              |
| `POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/me`         | Staff                                       |
| `GET /api/admin/stats`, `GET /api/admin/reviews`, `GET /api/admin/reviews/due` | Staff                                       |
| `GET /api/admin/resources/:id`, `POST /api/admin/resources/:id/reviews`        | Staff                                       |
| `PATCH /api/admin/resources/:id`, `POST /api/admin/resources`                  | Administrators                              |

## Deploying (Railway)

1. Create a Railway service from this repository with root directory `backend/server`.
2. Add the variables above: `DATABASE_URL` (Supabase Session pooler), `DATABASE_SSL=true`,
   `NODE_ENV=production`, `JWT_SECRET`, `PROXY_SECRET`, `CORS_ORIGINS`, `GEMINI_API_KEY`,
   `GROQ_API_KEY`, `AI_TIMEOUT_MS=8000`.
3. Run migrations, the seed and `admin:create` from your PC with `DATABASE_URL` pointing at Supabase.
4. Check `https://<your-app>.up.railway.app/health`. Calling `/api` directly should return 403;
   the site reaches it through Vercel.

## Checks

```bash
npm run lint
npm run format:check
npm test                                          # API and unit tests
TEST_DATABASE_URL=postgresql://... npm test       # also run DB integration tests (resets that DB)
```
