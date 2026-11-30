# Gold Truck Grant

The Gold Truck Foundation's site, grant application form and Telegram admin bot, all in one Next.js app.

- **Landing page and form:** `src/app`, `src/components`. Applicants submit in two steps: their details, then KYC.
- **Intake API:** `src/app/api/applications`. It validates submissions, stores them in Postgres and encrypts NIN/BVN.
- **Telegram admin bot:** `src/server/bot`, served by a webhook at `src/app/api/telegram/webhook`. Admins get an alert for every new application and can review, change status, add notes, view files, reveal NIN/BVN (logged) and delete.

Stack: Next.js, TypeScript, PostgreSQL, [grammY](https://grammy.dev), pnpm. Built for Vercel: it needs no long-running process and keeps no state in memory.

## Local development

```bash
pnpm install
cp .env.example .env.local     # fill it in (see below)
pnpm db:migrate                # create or upgrade the database tables
pnpm dev                       # site + API on http://localhost:3000
pnpm bot:dev                   # in a second terminal: the Telegram bot (long polling)
```

`pnpm bot:dev` receives Telegram updates by polling, so you don't need a public URL locally. **Starting it removes any webhook set for the same bot token.** Create a separate test bot in @BotFather for local development, so your deployed bot keeps working.

### Environment variables

| Variable | |
| --- | --- |
| `BOT_TOKEN` | From [@BotFather](https://t.me/BotFather). |
| `ADMIN_IDS` | Comma-separated Telegram user IDs that can manage applications. Send `/start` to the bot and it replies with your ID. |
| `DATABASE_URL` | Postgres connection string. On Vercel, use a **pooled** connection, e.g. Neon's `-pooler` host. |
| `ENCRYPTION_KEY` | Run `pnpm gen-key`. Encrypts NIN/BVN. **Back it up and never change it once data exists.** If it's lost, the stored NIN/BVN can't be read. |
| `TELEGRAM_WEBHOOK_SECRET` | Run `pnpm gen-secret`. Telegram sends it with every webhook call, which proves the call came from Telegram. |
| `TIMEZONE` | Time zone for dates shown in the bot. Default `Africa/Lagos`. |

All of these are server-only. None are exposed to the browser.

## Deploying to Vercel

1. **Import the repo** into Vercel.
2. **Add a database.** In the project, go to **Storage** → add **Neon** (Postgres) from the Marketplace. This sets `DATABASE_URL`; check that it's the pooled URL.
3. **Set environment variables** under **Settings → Environment Variables**: `BOT_TOKEN`, `ADMIN_IDS`, `ENCRYPTION_KEY`, `TELEGRAM_WEBHOOK_SECRET` and `TIMEZONE` if needed.
4. **Run migrations on each deploy.** Under **Settings → Build and Deployment**, set **Build Command** to:
   ```
   pnpm db:migrate && pnpm build
   ```
   and set **Node.js Version** to 22.x or newer.
5. **Deploy.**
6. **Point Telegram at the site.** Do this once per domain. From your machine, using the **production** bot token and webhook secret:
   ```bash
   BOT_TOKEN=<prod token> TELEGRAM_WEBHOOK_SECRET=<prod secret> pnpm bot:set-webhook https://your-domain.vercel.app
   ```
   Values given on the command line take precedence over `.env.local`.
7. **Each admin presses Start** on the bot once. Telegram won't let a bot message anyone who hasn't.

Check it's working: `https://your-domain/api/health` should return `{"ok":true}`, and `/menu` in Telegram should show the dashboard.

## How it fits Vercel's limits

- **Request size.** Vercel caps a request at 4.5 MB. The browser shrinks photos (selfie, NIN document) to about 1.3 MB before upload, and CVs are limited to 2.5 MB, so a submission always fits.
- **No memory between requests.** Rate limits, the bot's pending note/search prompts and scheduled message deletions are stored in Postgres (`migrations/002_serverless_state.sql`).
- **Work after the response.** Admin alerts and the 60-second auto-delete of revealed NIN/BVN messages use Next's `after()`. If a deletion is ever cut short, the next bot interaction removes the overdue message.

## Scripts

| | |
| --- | --- |
| `pnpm dev` / `pnpm build` / `pnpm start` | Next.js |
| `pnpm bot:dev` | Run the bot locally with long polling |
| `pnpm bot:set-webhook <https-url>` | Register the deployed webhook and the admin command menu |
| `pnpm db:migrate` | Apply pending migrations in `migrations/` |
| `pnpm test` | Unit tests. Set `TEST_DATABASE_URL` to also run the database tests against a **throwaway** database; they truncate every table. |
| `pnpm gen-key` / `pnpm gen-secret` | Generate `ENCRYPTION_KEY` / `TELEGRAM_WEBHOOK_SECRET` |

## Layout

```
migrations/                  SQL migrations, applied in filename order
scripts/                     migrate, bot-dev (polling), set-webhook
src/app/api/                 Route handlers: applications, KYC, Telegram webhook, health
src/lib/                     Shared with the browser: validation rules, form API client, image compression
src/server/                  Server-only: config, database, intake handlers, bot
test/
```
