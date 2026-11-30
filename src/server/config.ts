import { z } from "zod";

const csv = (value: string) =>
  value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

const schema = z.object({
  BOT_TOKEN: z.string().min(1, "BOT_TOKEN is required (get one from @BotFather)"),
  ADMIN_IDS: z
    .string()
    .default("")
    .transform(csv)
    .pipe(z.array(z.string().regex(/^\d+$/, "ADMIN_IDS must be numeric Telegram user IDs")))
    .transform((ids) => ids.map(Number)),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  ENCRYPTION_KEY: z
    .string()
    .min(1, "ENCRYPTION_KEY is required (generate one with `pnpm gen-key`)")
    .refine((v) => Buffer.from(v, "base64").length === 32, "ENCRYPTION_KEY must be 32 bytes, base64-encoded"),
  // Telegram sends this back on every webhook call, proving the call came from Telegram.
  TELEGRAM_WEBHOOK_SECRET: z
    .string()
    .regex(/^[A-Za-z0-9_-]{16,256}$/, "TELEGRAM_WEBHOOK_SECRET must be 16-256 characters of A-Z, a-z, 0-9, _ or -")
    .optional(),
  TIMEZONE: z
    .string()
    .default("Africa/Lagos")
    .refine((tz) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    }, "TIMEZONE must be an IANA zone such as Africa/Lagos"),
});

export type Config = z.infer<typeof schema> & { encryptionKey: Buffer };

let cached: Config | undefined;

/** Reads and validates env vars on first use, so `next build` doesn't need them. */
export function getConfig(env: NodeJS.ProcessEnv = process.env): Config {
  if (cached && env === process.env) return cached;
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`);
    throw new Error(`Invalid configuration:\n${lines.join("\n")}`);
  }
  const config = { ...parsed.data, encryptionKey: Buffer.from(parsed.data.ENCRYPTION_KEY, "base64") };
  if (env === process.env) cached = config;
  return config;
}
