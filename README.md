# Garage Log

Multi-car service/job tracker — clients, vehicles, jobs (with parts and
photos). Web app replacing an earlier native Expo/React Native version,
whose client-side-SQLite data layer turned out not to be a good fit for
running on the web (see git history / project notes for why).

## Running locally

```bash
pip install -r requirements.txt
python server.py
```

Opens on http://localhost:5050. With no `DATABASE_URL` set, it uses a local
`garage_log.db` SQLite file (gitignored). With no `SUPABASE_URL`/
`SUPABASE_SERVICE_KEY` set, uploaded photos save to `static/uploads/`
locally instead of Supabase Storage — both fallbacks are dev-only.

## Deploying to Render

Render's free web-service filesystem is wiped on every redeploy/restart, so
production needs two external pieces, both free:

1. **Postgres** (Supabase or Neon) — set its connection string as
   `DATABASE_URL`. Use the **pooler** connection string if using Supabase
   (its direct-connect host is IPv6-only, which Render can't reach).
2. **Supabase Storage** for photos — create a bucket (e.g. `job-photos`,
   set public), then set:
   - `SUPABASE_URL` — your project URL (`https://<ref>.supabase.co`)
   - `SUPABASE_SERVICE_KEY` — the service_role key (Project Settings → API)
   - `SUPABASE_BUCKET` — the bucket name (defaults to `job-photos`)

Can reuse the same Supabase project as another app (separate tables/bucket)
or use a dedicated one — either works, the app only needs the env vars.

Push to GitHub and connect the repo on Render, or use the `render.yaml`
Blueprint already in this repo.
