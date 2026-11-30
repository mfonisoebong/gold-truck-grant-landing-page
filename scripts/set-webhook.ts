// Points the Telegram bot at a deployed site, e.g.
//   pnpm bot:set-webhook https://goldtruck.vercel.app
// Run once per production URL (not needed on every deploy).
import { createBot } from "../src/server/bot/bot.ts";
import { getConfig } from "../src/server/config.ts";
import { createApplicationsRepo } from "../src/server/db/applications.ts";
import { createPool } from "../src/server/db/pool.ts";
import { createStateRepo } from "../src/server/db/state.ts";

const base = process.argv[2]?.replace(/\/$/, "");
if (!base || !/^https:\/\//.test(base)) {
  console.error("Usage: pnpm bot:set-webhook https://your-site.example  (must be https)");
  process.exit(1);
}

const config = getConfig();
if (!config.TELEGRAM_WEBHOOK_SECRET) {
  console.error("TELEGRAM_WEBHOOK_SECRET is not set. Generate one with `pnpm gen-secret`, and set the same value in Vercel.");
  process.exit(1);
}

// The database isn't touched here; the bot just needs its dependencies to be constructed.
const db = createPool(config.DATABASE_URL, 1);
const { bot, registerCommands } = createBot({
  token: config.BOT_TOKEN,
  adminIds: config.ADMIN_IDS,
  repo: createApplicationsRepo(db),
  state: createStateRepo(db),
  encryptionKey: config.encryptionKey,
  timeZone: config.TIMEZONE,
  defer: () => {},
});

const url = `${base}/api/telegram/webhook`;
await bot.api.setWebhook(url, {
  secret_token: config.TELEGRAM_WEBHOOK_SECRET,
  allowed_updates: ["message", "callback_query"],
});
await registerCommands();

const info = await bot.api.getWebhookInfo();
console.log(`[bot] webhook set to ${info.url}`);
if (info.last_error_message) console.warn(`[bot] Telegram's last delivery error: ${info.last_error_message}`);
await db.end();
