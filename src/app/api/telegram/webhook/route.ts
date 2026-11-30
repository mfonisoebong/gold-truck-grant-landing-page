import { webhookCallback } from "grammy";
import { getServices } from "@/server/services";

// Revealed NIN/BVN messages are deleted 60 s after sending, using after(); allow for that.
export const maxDuration = 90;

let handler: ((request: Request) => Promise<Response>) | undefined;

// Telegram calls this for every message or button press sent to the bot.
// Register it once per deployment with `pnpm bot:set-webhook <url>`.
//
// Note: no secret token is checked, so requests aren't verified as coming from Telegram.
export async function POST(request: Request) {
  const { telegram } = getServices();
  handler ??= webhookCallback(telegram.bot, "std/http", { timeoutMilliseconds: 50_000 });
  return handler(request);
}
