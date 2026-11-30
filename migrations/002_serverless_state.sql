-- State that used to live in process memory. Serverless functions don't keep
-- memory between requests, so it lives here instead.

-- "Send your note for #12…" / "What should I search for?" prompts, per admin chat.
CREATE TABLE bot_prompts (
  chat_id        BIGINT PRIMARY KEY,
  kind           TEXT NOT NULL CHECK (kind IN ('note', 'search')),
  application_id BIGINT REFERENCES applications (id) ON DELETE CASCADE,
  expires_at     TIMESTAMPTZ NOT NULL
);

-- Fixed-window rate limiting for the public intake endpoints.
CREATE TABLE rate_limits (
  key               TEXT PRIMARY KEY,
  window_started_at TIMESTAMPTZ NOT NULL,
  count             INTEGER NOT NULL
);

-- Telegram messages to delete later (revealed NIN/BVN).
CREATE TABLE bot_scheduled_deletions (
  chat_id    BIGINT NOT NULL,
  message_id BIGINT NOT NULL,
  delete_at  TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (chat_id, message_id)
);

CREATE INDEX bot_scheduled_deletions_due_idx ON bot_scheduled_deletions (delete_at);
