# Gold Truck Grant: landing page

The Gold Truck Foundation's site and grant application form, built with Next.js.

Applicants apply in two steps: their details, the grant amount they're requesting and a selfie, then identity verification (KYC). Both steps are submitted to the **separate bot service** in [`gold-truck-grant-bot`](../gold-truck-grant-bot). That service stores the application and notifies admins on Telegram.

## Local development

```bash
pnpm install
cp .env.example .env.local
pnpm dev                      # http://localhost:3000
```

To submit the form locally, run the bot too (`pnpm dev` in `gold-truck-grant-bot`). Its `ALLOWED_ORIGINS` must include `http://localhost:3000`.

### Environment variables

| Variable | |
| --- | --- |
| `NEXT_PUBLIC_APPLICATIONS_API_URL` | Base URL of the bot's intake API, e.g. `http://localhost:4000` or `https://api.goldtruck.org`. It's baked in at build time, so set it before building. |

## Deploying

Step-by-step instructions for **shared hosting** and a **VPS** are in [`deployment.txt`](deployment.txt).

The site can also be exported as plain HTML/CSS/JS files that any web host can serve, with no Node.js needed:

```bash
pnpm build:static        # writes the site to ./out
```

## Deploying to Vercel

1. Deploy the bot first (see its README). It needs a public HTTPS URL.
2. In this project's Vercel settings, set `NEXT_PUBLIC_APPLICATIONS_API_URL` to that URL, then deploy.
3. Add this site's URL (e.g. `https://goldtruck.vercel.app`) to the bot's `ALLOWED_ORIGINS` and restart the bot. Otherwise the browser blocks form submissions.

## Where things live

```
src/app/                     Page and layout
src/components/landing/      Landing page sections
src/components/apply/        Application form (modal, fields)
src/lib/validation.ts        Form rules. The bot re-checks them, so keep the two in step.
src/lib/applications-api.ts  Sends the form to the bot's API
src/lib/compress-image.ts    Shrinks photos before upload
```
