// Runs the Telegram bot locally with long polling, so you don't need a public
// URL during development:  pnpm bot:dev  (alongside `pnpm dev`).
//
// ⚠️ Starting this removes any webhook registered for the same bot token.
// Use a separate test bot from @BotFather for local development, or run
// `pnpm bot:set-webhook <url>` again afterwards.
import { createBot } from "../src/server/bot/bot.ts";
import { getConfig } from "../src/server/config.ts";
import { createApplicationsRepo } from "../src/server/db/applications.ts";
import { migrate } from "../src/server/db/migrate.ts";
import { createPool } from "../src/server/db/pool.ts";
import { createStateRepo } from "../src/server/db/state.ts";

const config = getConfig();
if (!config.ADMIN_IDS.length) {
  console.warn("[bot] ADMIN_IDS is empty: nobody can manage applications. Send /start to the bot to find your ID.");
}

const db = createPool(config.DATABASE_URL, 3);
await migrate(db);

const { bot, registerCommands } = createBot({
  token: config.BOT_TOKEN,
  adminIds: config.ADMIN_IDS,
  repo: createApplicationsRepo(db),
  state: createStateRepo(db),
  encryptionKey: config.encryptionKey,
  timeZone: config.TIMEZONE,
  defer: (task) => void task().catch((err) => console.error("[bot] background task failed", err)),
});

try {
  await bot.init();
} catch (err) {
  await db.end();
  throw new Error("Telegram rejected BOT_TOKEN. Check the token from @BotFather.", { cause: err });
}
await registerCommands();

const webhook = await bot.api.getWebhookInfo();
if (webhook.url) console.warn(`[bot] removing webhook ${webhook.url} to poll locally`);

void bot.start({ onStart: () => console.log(`[bot] @${bot.botInfo.username} is polling for updates (Ctrl+C to stop)`) });

const stop = async () => {
  await bot.stop();
  await db.end();
  process.exit(0);
};
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());
