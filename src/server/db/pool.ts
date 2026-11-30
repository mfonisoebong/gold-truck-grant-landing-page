import pg from "pg";

// Return BIGINT (int8) columns as JS numbers: our ids and Telegram user ids
// stay well inside Number.MAX_SAFE_INTEGER.
pg.types.setTypeParser(pg.types.builtins.INT8, (v) => Number(v));

export type Db = pg.Pool;

export function createPool(connectionString: string, max = 10): Db {
  const pool = new pg.Pool({ connectionString, max, idleTimeoutMillis: 10_000 });
  pool.on("error", (err) => console.error("[db] idle client error", err));
  return pool;
}

// One small pool per server instance. Kept on globalThis so `next dev` hot reloads
// don't open a new pool on every edit. On Vercel use a *pooled* connection string
// (e.g. Neon's "-pooler" host), as many instances may run at once.
const globalForDb = globalThis as unknown as { __goldTruckDb?: Db };

export function getDb(connectionString: string): Db {
  globalForDb.__goldTruckDb ??= createPool(connectionString, 3);
  return globalForDb.__goldTruckDb;
}
