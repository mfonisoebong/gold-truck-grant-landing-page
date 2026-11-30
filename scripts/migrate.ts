// Applies pending SQL migrations from ./migrations. Run before deploying:
//   pnpm db:migrate
import { migrate } from "../src/server/db/migrate.ts";
import { createPool } from "../src/server/db/pool.ts";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const db = createPool(url, 1);
try {
  await migrate(db);
  console.log("[db] migrations up to date");
} finally {
  await db.end();
}
