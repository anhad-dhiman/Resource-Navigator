# Resource Navigator: frontend

React (Vite) and Tailwind CSS interface for the Community Resource Navigator: the public search
site and the staff admin portal. It talks to the Express backend only through JSON requests, and
every call lives in `src/api/client.js`.

## Run locally

Start the backend first (see [`../backend/README.md`](../backend/README.md)) on port 3000. Then:

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```

In development, Vite proxies `/api` and `/health` to `http://127.0.0.1:3000`, so no CORS setup is
needed. To use a backend on another port: `BACKEND_URL=http://localhost:4000 npm run dev`.

## Pages

| Route                     | Page                                                                    |
| ------------------------- | ----------------------------------------------------------------------- |
| `/`                       | Search: text box, city filter, category chips, results and summary      |
| `/resources`              | Browse every verified listing by city and category                      |
| `/resources/:id`          | Listing details                                                         |
| `/about`                  | How it works, how listings are verified, privacy policy                 |
| `/admin/login`            | Staff sign-in                                                           |
| `/admin`                  | Dashboard: counts by status, review queue, listings due for review      |
| `/admin/resources/:id`    | Review page: 7-point checklist, Verify, Flag or Reject, edit details    |
| `/admin/resources/new`    | Add a listing (administrators only)                                     |

## How a search looks

1. Results appear as soon as the database answers; a progress panel shows while waiting.
2. A second request fetches the AI summary, which fills in above the cards.
3. An emergency request shows a red 9-1-1 banner (9-8-8 for self-harm) above the results.
4. An off-topic request gets a message instead of results; no match shows the 211 BC referral.
5. A failed search is retried once.

## Structure

```
src/
  api/client.js        every backend call, public and admin
  context/             app state: selected city and the latest search (memory only)
  components/          SearchBar, ResourceCard, SummaryPanel, SearchProgress, EmergencyBanner, badges
  pages/               Home, Resources, ResourceDetail, About
  admin/               sign-in, dashboard, review page, edit and add forms, route guard
  lib/                 formatting, category colours, sorting, useApi hook
```

**Privacy:** the search text is kept in memory only. It is never put in the URL, localStorage or
analytics. The admin session is an httpOnly cookie set by the backend; the frontend never sees or
stores the token.

## Admin accounts

Create staff accounts with `npm run admin:create` in `backend/server` (see the backend README).
There is no public sign-up. Moderators can review listings; administrators can also edit and add
them. Sessions end after 1 hour.

## Checks

```bash
npm run lint           # ESLint, including jsx-a11y accessibility rules
npm run format:check
npm test               # Vitest + Testing Library
npm run build
```

## Deploying (Vercel)

Set the project root to `frontend` and add two environment variables in Vercel:

- `BACKEND_URL`: the backend's address, e.g. `https://your-app.up.railway.app` (no trailing slash)
- `PROXY_SECRET`: the same secret as the backend's `PROXY_SECRET`

`vercel.json` forwards `/api/*` to `BACKEND_URL` and adds the secret as an `x-proxy-secret`
header. The backend refuses `/api` requests without it, so nobody can call the backend directly
and fake their IP address to get around rate limits. The browser only talks to the Vercel domain,
so there is no CORS setup and the admin cookie works. Leave `VITE_API_URL` empty. Every other
route is sent to `index.html`, so refreshing on `/resources/8` works.

Redeploy after changing either variable; Vercel only applies them to new deployments.
