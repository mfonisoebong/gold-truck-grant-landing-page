import { after } from "next/server";
import { createBot } from "./bot/bot.ts";
import { getConfig } from "./config.ts";
import { createApplicationsRepo } from "./db/applications.ts";
import { getDb } from "./db/pool.ts";
import { createStateRepo } from "./db/state.ts";
import type { IntakeDeps } from "./intake.ts";

// Wiring for code running inside Next.js (route handlers). Built on first use
// and reused for the life of the server instance.

let services: ReturnType<typeof build> | undefined;

function build() {
  const config = getConfig();
  const db = getDb(config.DATABASE_URL);
  const repo = createApplicationsRepo(db);
  const state = createStateRepo(db);
  const telegram = createBot({
    token: config.BOT_TOKEN,
    adminIds: config.ADMIN_IDS,
    repo,
    state,
    encryptionKey: config.encryptionKey,
    timeZone: config.TIMEZONE,
    defer: (task) => after(task),
  });

  const intake: IntakeDeps = {
    repo,
    state,
    encryptionKey: config.encryptionKey,
    // Notify admins after the applicant has their response.
    onSubmitted: (id) =>
      after(() => telegram.notifyNewApplication(id).catch((err) => console.error(`[bot] failed to notify admins about #${id}`, err))),
  };

  return { config, db, intake, telegram };
}

export function getServices() {
  services ??= build();
  return services;
}
