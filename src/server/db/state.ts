import type { Db } from "./pool.ts";

export type Prompt = { kind: "note"; appId: number } | { kind: "search" };

const PROMPT_TTL = "10 minutes";

/** Short-lived bot state that must survive across serverless invocations. */
export function createStateRepo(db: Db) {
  return {
    // ------------------------------------------------------------ prompts

    async setPrompt(chatId: number, prompt: Prompt) {
      await db.query(
        `INSERT INTO bot_prompts (chat_id, kind, application_id, expires_at)
         VALUES ($1, $2, $3, now() + interval '${PROMPT_TTL}')
         ON CONFLICT (chat_id) DO UPDATE
           SET kind = EXCLUDED.kind, application_id = EXCLUDED.application_id, expires_at = EXCLUDED.expires_at`,
        [chatId, prompt.kind, prompt.kind === "note" ? prompt.appId : null],
      );
    },

    /** Removes and returns the chat's pending prompt, if it hasn't expired. */
    async takePrompt(chatId: number): Promise<Prompt | null> {
      const { rows } = await db.query<{ kind: "note" | "search"; application_id: number | null; live: boolean }>(
        "DELETE FROM bot_prompts WHERE chat_id = $1 RETURNING kind, application_id, expires_at > now() AS live",
        [chatId],
      );
      const row = rows[0];
      if (!row?.live) return null;
      if (row.kind === "note") return row.application_id ? { kind: "note", appId: row.application_id } : null;
      return { kind: "search" };
    },

    async clearPrompt(chatId: number) {
      const { rowCount } = await db.query("DELETE FROM bot_prompts WHERE chat_id = $1 AND expires_at > now()", [chatId]);
      return rowCount === 1;
    },

    // ------------------------------------------------------------ rate limiting

    /** Counts a hit for `key`; returns whether it's allowed and when the window resets. */
    async hit(key: string, max: number, windowSeconds: number) {
      const { rows } = await db.query<{ count: number; reset_in: number }>(
        `INSERT INTO rate_limits (key, window_started_at, count) VALUES ($1, now(), 1)
         ON CONFLICT (key) DO UPDATE SET
           count = CASE WHEN rate_limits.window_started_at <= now() - make_interval(secs => $2)
                        THEN 1 ELSE rate_limits.count + 1 END,
           window_started_at = CASE WHEN rate_limits.window_started_at <= now() - make_interval(secs => $2)
                        THEN now() ELSE rate_limits.window_started_at END
         RETURNING count,
           ceil(extract(epoch FROM window_started_at + make_interval(secs => $2) - now()))::int AS reset_in`,
        [key, windowSeconds],
      );
      // Occasionally clear out old windows so the table stays small.
      if (Math.random() < 0.02) {
        db.query("DELETE FROM rate_limits WHERE window_started_at < now() - interval '1 day'").catch(() => {});
      }
      const row = rows[0]!;
      return { allowed: row.count <= max, retryAfterSeconds: Math.max(1, row.reset_in) };
    },

    // ------------------------------------------------------------ scheduled message deletion

    async scheduleDeletion(chatId: number, messageId: number, afterSeconds: number) {
      await db.query(
        `INSERT INTO bot_scheduled_deletions (chat_id, message_id, delete_at)
         VALUES ($1, $2, now() + make_interval(secs => $3)) ON CONFLICT DO NOTHING`,
        [chatId, messageId, afterSeconds],
      );
    },

    /** Claims (removes) every deletion that is due, so only one caller acts on each. */
    async claimDueDeletions(limit = 50) {
      const { rows } = await db.query<{ chat_id: number; message_id: number }>(
        `DELETE FROM bot_scheduled_deletions
          WHERE (chat_id, message_id) IN (
            SELECT chat_id, message_id FROM bot_scheduled_deletions
             WHERE delete_at <= now() ORDER BY delete_at LIMIT $1 FOR UPDATE SKIP LOCKED)
         RETURNING chat_id, message_id`,
        [limit],
      );
      return rows;
    },
  };
}

export type StateRepo = ReturnType<typeof createStateRepo>;
