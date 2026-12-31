# MenuReel AI

MenuReel AI turns a restaurant's dish photo into a vertical reel. An owner uploads a reference clip, a dish photo, and a background photo, then downloads a 9:16 MP4.

## Testing setup: data resets

For this first test deploy, the app needs **no external services**.

- Accounts and jobs are stored in a local SQLite file.
- Uploads and finished videos are stored on the web service disk.

A free Render web service has an ephemeral filesystem and spins down after inactivity. **Every restart, redeploy, or spin-down deletes accounts, reels, and uploads.** That is expected for now.

Later, set `DATABASE_URL` to switch to Postgres, and set the `S3_*` variables to switch uploads and videos to S3-compatible storage such as Cloudflare R2. No code change is required.

## Environment variables

| Name | Required now | Purpose |
| --- | --- | --- |
| `DATA_DIR` | No | Folder for the SQLite file and local uploads. Defaults to `./data`. |
| `META_MUSE_API_KEY` | No | Meta Model API key. If it is unset, the app stays in demo mode and returns a sample reel. Create the key at [dev.meta.ai](https://dev.meta.ai). |
| `ADMIN_EMAIL` | No | Email of the owner account that can open `/admin` and change monthly allowances. |
| `DAILY_SPEND_CAP_USD` | No | Global daily cap for paid generation. Defaults to `10`. |
| `META_CONCURRENCY` | No | How many Meta jobs may run at once. Defaults to `4`. Extra jobs wait in the queue. |
| `APP_PUBLIC_URL` | No | Public site URL, used when the video service must fetch a short-lived input link. Render also provides `RENDER_EXTERNAL_URL`. |
| `DATABASE_URL` | Later | When set, users and jobs use this Postgres database instead of SQLite. |
| `DATABASE_URL_UNPOOLED` | Later | Optional direct Postgres URL used only while applying migrations. |
| `S3_ENDPOINT` | Later | S3-compatible endpoint, for example `https://<accountid>.r2.cloudflarestorage.com`. |
| `S3_REGION` | Later | Region. Use `auto` for Cloudflare R2. |
| `S3_BUCKET` | Later | Bucket name. |
| `S3_ACCESS_KEY_ID` | Later | Storage access key. |
| `S3_SECRET_ACCESS_KEY` | Later | Storage secret. |
| `PORT` | Set by Render | HTTP port. The app listens on `0.0.0.0`. |
| `NODE_VERSION` | Recommended | Use `24.24.0` so the built-in SQLite module is available. |

Paid generation runs only when `META_MUSE_API_KEY` is set. Failed jobs are retried once and do not use up a monthly reel.

## Local run

```bash
npm ci
npm run dev
```

Open `http://127.0.0.1:3000`.

## Deploy on Render

1. Push this repository to GitHub, GitLab, or Bitbucket. Render Blueprints sync from those hosts.
2. In the Render Dashboard, choose **New > Blueprint**.
3. Connect the repository and apply `render.yaml`. It creates one free web service named `menureel-ai`.
4. When Render asks for `META_MUSE_API_KEY`, leave it empty to test in demo mode. Add the key later when you want real reels.
5. When Render asks for `ADMIN_EMAIL`, enter the owner login email, or leave it empty until you need the admin page.
6. Wait for the deploy, then open the `onrender.com` URL. No Postgres database and no object-storage bucket are required for this test deploy.

The job queue runs inside the web process, because a free Render service cannot run a separate worker. After a spin-down, unfinished jobs are stored only until that restart. Once Postgres is connected, jobs resume from the database after a restart.

## Limits to know

- Muse Video 2 is limited to 20 requests per minute per Meta team.
- Reference clips are converted on the server to MP4, 720x1280, 24 fps, with rotation removed, and trimmed to 30 seconds; the generated reel is capped per plan (Free and Starter 15s, Pro, Max and Business 30s).
- Meta's Geographic Use Policy says Muse Video 2 may not be accessed from, or offered to end users located in, Illinois or Texas.
- Each account starts with 3 free reels per month.
