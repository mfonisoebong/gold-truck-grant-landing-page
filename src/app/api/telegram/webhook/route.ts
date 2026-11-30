import { webhookCallback } from "grammy";
import { getServices } from "@/server/services";

// Revealed NIN/BVN messages are deleted 60 s after sending, using after(); allow for that.
export const maxDuration = 90;

let handler: ((request: Request) => Promise<Response>) | undefined;

// Telegram calls this for every message or button press sent to the bot.
// Register it once per deployment with `pnpm bot:set-webhook <url>`.
export async function POST(request: Request) {
  const { config, telegram } = getServices();
  if (!config.TELEGRAM_WEBHOOK_SECRET) {
    console.error("[bot] TELEGRAM_WEBHOOK_SECRET is not set; refusing webhook calls");
    return new Response("Webhook not configured", { status: 503 });
  }
  handler ??= webhookCallback(telegram.bot, "std/http", {
    // Telegram echoes this header back; anything without it didn't come from Telegram.
    secretToken: config.TELEGRAM_WEBHOOK_SECRET,
    timeoutMilliseconds: 50_000,
  });
  return handler(request);
}
