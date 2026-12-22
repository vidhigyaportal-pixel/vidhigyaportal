# Vidhigya Portal

Student learning app, public website and admin back office for Vidhigya (CLAT, AILET, CLAT PG, IPMAT, CUET).
Vite + React + TypeScript + Supabase. Read `CONTEXT.md` (how the system works) and `PROGRESS.md` (what is done, what is left, what to do next)
before changing anything, and update `PROGRESS.md` when you finish.

## Run locally

```bash
npm install
npm run dev        # http://localhost:8080
```

Needs a `.env` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.

On Windows PowerShell, if `npm` fails with "running scripts is disabled on this system", either run
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, or call `npm.cmd` instead of `npm`.

## Other scripts

- `npm run build` - regression guard + sitemap + production build
- `npm test` - Vitest suite
- `npm run lint` - ESLint
