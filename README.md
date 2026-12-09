# Resource Navigator

Community Resource Navigator for Metro Vancouver. Residents describe a need in plain
language, like _"I can't pay rent and I'm running low on food"_, and get verified local
services for food, housing, legal aid, health and senior support. Staff verify every listing
through an admin portal.

**Live site:** https://resource-navigator-three.vercel.app

PostgreSQL is the single source of truth. AI interprets the request and writes a short summary,
but every result shown is a verified database record. The AI never supplies a name, address or
phone number.

## How it works

```
Browser ──▶ Vercel (React app) ──/api + secret header──▶ Railway (Express API) ──▶ Supabase (PostgreSQL)
                                                                   │
                                                                   └──▶ Gemini, then Groq (backup)
```

1. The user types a need and optionally picks a city.
2. The API asks Gemini to interpret it: intent, urgency, categories, keywords and city. Categories
   and cities can only be values that exist in the database.
3. The API returns verified listings for those categories, ranked by the keywords. Only listings
   whose latest review is Verified are visible to the public.
4. The browser then requests a 2–3 sentence summary of why these services were shown.
5. If Gemini fails, Groq is tried. If both fail (or no keys are set), PostgreSQL full-text search
   runs on the user's own words and no summary is shown.

Off-topic requests get a message instead of results, emergencies show a 9-1-1 banner (9-8-8 for
self-harm), and no match shows the 211 BC referral.

## Features

**Public site:** plain-language search, city filter and category chips, results first with the
summary after, a progress panel while searching, resource cards and detail pages (tap to call,
directions, last-reviewed date), a browse page for all listings, and an About page with the
privacy policy. No account is needed.

**Admin portal** (`/admin`): staff sign-in, a dashboard with counts by status, the review queue and
listings due for their monthly review, a review page with a 7-point checklist and Verify, Flag or
Reject, and (administrators only) editing and adding listings. Edited and new listings stay hidden
until they are verified again.

## Repository layout

```
backend/
  server/          Express API, migrations, seed data, scripts, tests
  docs/            API reference and database schema
  README.md        backend setup, configuration and deployment
frontend/
  src/             React app: public pages and the admin portal
  vercel.json      forwards /api to the backend with the shared secret
  README.md        frontend setup, structure and deployment
```

## Tech stack

| Layer    | Tools                                                                      |
| -------- | -------------------------------------------------------------------------- |
| Frontend | React 19 (Vite), Tailwind CSS, React Router                                |
| Backend  | Node.js 20+, Express 5                                                     |
| Database | PostgreSQL 14+ (local in development, Supabase in production)              |
| AI       | Google Gemini Flash-Lite, Groq as backup (both optional)                   |
| Security | bcrypt, JWT in an httpOnly cookie, helmet, rate limits, row-level security |
| Testing  | Vitest, Supertest, Testing Library, k6                                     |
| Hosting  | Vercel (frontend), Railway (backend), Supabase (database)                  |

## Quick start

You need Node.js 20+ and a PostgreSQL 14+ database.

**1. Backend** (terminal 1)

```bash
cd backend/server
npm install
cp .env.example .env          # set DATABASE_URL and JWT_SECRET
npm run db:migrate            # tables, view, indexes, row-level security, checklist column
npm run db:seed               # load the verified records
npm run admin:create -- --username yourname --role administrator
npm run dev                   # http://localhost:3000
```

**2. Frontend** (terminal 2)

```bash
cd frontend
npm install
npm run dev                   # http://localhost:5173
```

Open http://localhost:5173. Staff sign in at http://localhost:5173/admin/login. Vite proxies
`/api` and `/health` to the backend, so no CORS setup is needed in development.

Add `GEMINI_API_KEY` and `GROQ_API_KEY` to `backend/server/.env` to turn on AI search. Without
them, search uses PostgreSQL full-text search. See the [backend README](backend/README.md) for
every setting.

## Deployment

| Part     | Host     | Setup                                                                                                      |
| -------- | -------- | ---------------------------------------------------------------------------------------------------------- |
| Database | Supabase | Data API off. Run `db:migrate`, `db:seed` and `admin:create` from a PC against it                          |
| Backend  | Railway  | Root `backend/server`; settings in the [backend README](backend/README.md#deploying-railway)               |
| Frontend | Vercel   | Root `frontend`; `BACKEND_URL` and `PROXY_SECRET` ([frontend README](frontend/README.md#deploying-vercel)) |

## Privacy and security

- Search text is never stored, logged or put in the URL. There are no user accounts.
- The API only accepts requests forwarded by Vercel with the shared `PROXY_SECRET`, and reads
  the visitor's IP from Vercel's own header, so rate limits cannot be bypassed.
- The admin session is an httpOnly cookie the frontend cannot read.
- Row-level security blocks Supabase's public API; the backend uses parameterized SQL only.
- On Gemini's free tier, Google may use what you send to improve its products. Use the paid tier
  before real users rely on the app.

## Checks

Run these in both `backend/server` and `frontend`:

```bash
npm run lint
npm run format:check
npm test
```

The frontend also has `npm run build`. Set `TEST_DATABASE_URL` to an empty database to include the
backend's database tests (it resets that database).

## Status

Built: AI-assisted public search with fallbacks, browse and detail pages, the admin review workflow
(checklist, monthly review, editing and adding listings), and production deployment.

Not built yet: public "suggest a resource" and "report a problem" forms, and sorting results by
distance.

## More documentation

- [Backend README](backend/README.md): configuration, scripts, migrations, Railway deployment
- [Frontend README](frontend/README.md): structure, admin pages, Vercel deployment
- [API reference](backend/docs/api.md)
- [Database schema](backend/docs/schema.md)

## Team

INFO 4290, Group 2: Anhad Dhiman (team lead, full stack) and Surajpal Rakhra (admin portal).
