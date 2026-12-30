# NALERO COMPANY LIMITED – website

Bilingual (Kiswahili / English) company website with an admin dashboard and the NALERO AI ASSISTANT.
Next.js, PostgreSQL, S3-compatible file storage, Anthropic API.

## Run locally

Needs Node 22+ and Docker.

```sh
npm install
docker compose up -d            # Postgres and local file storage
cp .env.example .env.local      # then set SETUP_TOKEN and ANTHROPIC_API_KEY
echo "LOCAL_STORAGE_PROXY=1" >> .env.local
npm run dev                     # http://localhost:8080
```

The database tables are created automatically from `db/schema.sql`.

## Environment variables

See `.env.example`. All of them are server-only; no key reaches the browser.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Photo, video and logo storage |
| `S3_FORCE_PATH_STYLE`, `S3_PUBLIC_ENDPOINT` | Only if your storage provider needs them |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | AI assistant |
| `SETUP_TOKEN` | Creates the first General Admin (16+ characters) |

## First General Admin account

1. Set `SETUP_TOKEN` to a long random value (`openssl rand -hex 24`).
2. Open `https://your-site/admin/setup`.
3. Enter the token, your name, email and a password of 10+ characters.

The page only works while no account exists. Afterwards sign in at `/admin/login` and create other
accounts under **Wasimamizi / Administrators**.

Then, under **Taarifa za Kampuni / Company settings**, upload the logo and add the WhatsApp group link.
Add services, projects and AI knowledge, and publish them. Visitors and the assistant see published items only.

## Roles

| Action | General | Normal |
|---|---|---|
| Add and edit services and projects, upload files | yes | yes |
| View customer requests | yes | yes |
| Publish, unpublish, delete | yes | no |
| Approve or reject requests | yes | no |
| AI knowledge, company settings, administrators, activity log | yes | no |

A Normal Admin's edit to an already published item is visible immediately.

## Deploy on Railway

1. In the project, add the **PostgreSQL** template and a **Bucket**.
2. On the web service set `DATABASE_URL=${{Postgres.DATABASE_URL}}`, map the bucket's credentials to the
   `S3_*` variables, and set `SETUP_TOKEN` and `ANTHROPIC_API_KEY`.
3. Only then merge or deploy. `railway.json` checks `/api/health`, so a deploy without a database is rejected.

## Deploy on Vercel

1. Push the repository to GitHub and import it at vercel.com (framework: Next.js).
2. Create a PostgreSQL database (Neon, Supabase, or Railway with its public connection URL).
3. Create an S3-compatible bucket (Cloudflare R2, AWS S3, or a Railway Bucket). Keep it private.
4. Add the variables above under *Settings → Environment Variables* and deploy.
5. Open `/admin/setup`.

## File uploads

Files go from the browser straight to the bucket. The app tries to set the bucket's CORS rule itself.
If uploads fail in the browser, add this rule in the storage provider: origin = your site,
methods `PUT, GET, HEAD`, headers `*`.

Limits: images JPG/PNG/WEBP up to 10 MB, videos MP4/WEBM up to 200 MB. iPhone `.mov` videos must be converted to MP4.

## Security

- Passwords hashed with scrypt; sessions are random tokens, stored hashed, in an HTTP-only cookie.
- Every admin action is authorised on the server (`app/api/admin/[...path]/route.js`).
- Cross-site writes are refused; sign-in, chat and request forms are rate limited.
- The bucket is private; visitors get short-lived links to published files only.
- Database triggers make the activity log append-only and keep at least one active General Admin.
  The app connects with a single database user, so row-level security policies are not used.
