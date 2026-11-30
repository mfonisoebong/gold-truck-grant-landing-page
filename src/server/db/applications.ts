import { hashToken, newToken, tokenMatches } from "../lib/crypto.ts";
import { safeFilename } from "../lib/files.ts";
import type { ApplicationData, UploadedFile } from "../lib/validation.ts";
import type { PoolClient } from "pg";
import type { Db } from "./pool.ts";

export const STATUSES = ["pending_kyc", "submitted", "in_review", "shortlisted", "approved", "rejected"] as const;
export type Status = (typeof STATUSES)[number];
export const isStatus = (v: string): v is Status => (STATUSES as readonly string[]).includes(v);

export const FILE_KINDS = ["selfie", "cv", "nin_document"] as const;
export type FileKind = (typeof FILE_KINDS)[number];
export const isFileKind = (v: string): v is FileKind => (FILE_KINDS as readonly string[]).includes(v);

export type Admin = { id: number; name: string };

export type ApplicationSummary = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  status: Status;
  /** Null only for applications made before the amount field existed. */
  amount_requested_usd: number | null;
  created_at: Date;
};

export type Application = ApplicationSummary & {
  public_id: string;
  phone: string;
  nin_encrypted: string | null;
  bvn_encrypted: string | null;
  kyc_consent_at: Date | null;
  submitted_at: Date | null;
  status_changed_at: Date | null;
  status_changed_by: number | null;
  status_changed_by_name: string | null;
  files: { kind: FileKind; filename: string; mime_type: string; size_bytes: number }[];
  note_count: number;
};

export type StoredFile = { filename: string; mime_type: string; data: Buffer };

export type ApplicationEvent = {
  type: "status" | "note" | "kyc_revealed" | "created" | "kyc_submitted";
  admin_name: string | null;
  from_status: Status | null;
  to_status: Status | null;
  body: string | null;
  created_at: Date;
};

const FILE_FALLBACK_NAMES: Record<FileKind, string> = { selfie: "selfie", cv: "cv", nin_document: "nin-document" };

async function inTransaction<T>(db: Db, fn: (q: Db | PoolClient) => Promise<T>): Promise<T> {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function insertFile(q: Db | PoolClient, applicationId: number, kind: FileKind, file: UploadedFile) {
  await q.query(
    `INSERT INTO application_files (application_id, kind, filename, mime_type, size_bytes, data)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [applicationId, kind, safeFilename(file.name, file.mime, FILE_FALLBACK_NAMES[kind]), file.mime, file.data.length, file.data],
  );
}

export function createApplicationsRepo(db: Db) {
  return {
    /** Step 1 of the form. Returns the one-time token the browser needs to attach KYC. */
    async create(data: ApplicationData) {
      const kycToken = newToken();
      const row = await inTransaction(db, async (q) => {
        const { rows } = await q.query<{ id: number; public_id: string }>(
          `INSERT INTO applications (first_name, last_name, email, phone, amount_requested_usd, kyc_token_hash)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, public_id`,
          [data.firstName, data.lastName, data.email, data.phone, data.amountUsd, hashToken(kycToken)],
        );
        const app = rows[0]!;
        await insertFile(q, app.id, "selfie", data.selfie);
        if (data.cv) await insertFile(q, app.id, "cv", data.cv);
        return app;
      });
      return { id: row.id, publicId: row.public_id, kycToken };
    },

    /** Step 2 of the form. NIN/BVN must already be encrypted. */
    async attachKyc(
      publicId: string,
      token: string,
      kyc: { ninEncrypted: string; bvnEncrypted: string; ninDocument: UploadedFile },
    ): Promise<{ ok: true; id: number } | { ok: false; reason: "not_found" | "already_submitted" }> {
      return inTransaction(db, async (q) => {
        const { rows } = await q.query<{ id: number; status: Status; kyc_token_hash: string | null }>(
          "SELECT id, status, kyc_token_hash FROM applications WHERE public_id = $1 FOR UPDATE",
          [publicId],
        );
        const app = rows[0];
        // A wrong token is reported as not_found so ids can't be probed.
        if (!app || !tokenMatches(token, app.kyc_token_hash)) return { ok: false, reason: "not_found" } as const;
        if (app.status !== "pending_kyc") return { ok: false, reason: "already_submitted" } as const;

        await q.query(
          `UPDATE applications
              SET nin_encrypted = $2, bvn_encrypted = $3, kyc_consent_at = now(), submitted_at = now(),
                  status = 'submitted', kyc_token_hash = NULL, updated_at = now()
            WHERE id = $1`,
          [app.id, kyc.ninEncrypted, kyc.bvnEncrypted],
        );
        await insertFile(q, app.id, "nin_document", kyc.ninDocument);
        return { ok: true, id: app.id } as const;
      });
    },

    async list(filter: Status | "all", limit: number, offset: number) {
      const where = filter === "all" ? "" : "WHERE status = $3";
      const params: unknown[] = [limit, offset];
      if (filter !== "all") params.push(filter);
      const [{ rows }, count] = await Promise.all([
        db.query<ApplicationSummary>(
          `SELECT id, first_name, last_name, email, status, amount_requested_usd, created_at FROM applications ${where}
           ORDER BY created_at DESC, id DESC LIMIT $1 OFFSET $2`,
          params,
        ),
        db.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM applications ${filter === "all" ? "" : "WHERE status = $1"}`,
          filter === "all" ? [] : [filter],
        ),
      ]);
      return { rows, total: count.rows[0]!.n };
    },

    async search(query: string, limit = 20) {
      const term = `%${query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      // Phones are stored as +234…; let "0803…" and "234803…" match too.
      const digits = query.replace(/\D/g, "").replace(/^(234|0)/, "");
      const { rows } = await db.query<ApplicationSummary>(
        `SELECT id, first_name, last_name, email, status, amount_requested_usd, created_at FROM applications
          WHERE (first_name || ' ' || last_name) ILIKE $1
             OR email ILIKE $1
             OR ($2 <> '' AND length($2) >= 4 AND phone LIKE '%' || $2 || '%')
          ORDER BY created_at DESC LIMIT $3`,
        [term, digits, limit],
      );
      return rows;
    },

    async get(id: number): Promise<Application | null> {
      const { rows } = await db.query<Omit<Application, "files">>(
        `SELECT a.id, a.public_id, a.first_name, a.last_name, a.email, a.phone, a.status, a.amount_requested_usd,
                a.nin_encrypted, a.bvn_encrypted, a.kyc_consent_at, a.submitted_at,
                a.status_changed_at, a.status_changed_by, a.created_at,
                (SELECT e.admin_name FROM application_events e
                  WHERE e.application_id = a.id AND e.type = 'status'
                  ORDER BY e.created_at DESC LIMIT 1) AS status_changed_by_name,
                (SELECT count(*)::int FROM application_events e
                  WHERE e.application_id = a.id AND e.type = 'note') AS note_count
           FROM applications a WHERE a.id = $1`,
        [id],
      );
      const app = rows[0];
      if (!app) return null;
      const files = await db.query<Application["files"][number]>(
        "SELECT kind, filename, mime_type, size_bytes FROM application_files WHERE application_id = $1 ORDER BY kind",
        [id],
      );
      return { ...app, files: files.rows };
    },

    async getFile(id: number, kind: FileKind): Promise<StoredFile | null> {
      const { rows } = await db.query<StoredFile>(
        "SELECT filename, mime_type, data FROM application_files WHERE application_id = $1 AND kind = $2",
        [id, kind],
      );
      return rows[0] ?? null;
    },

    /** Returns the previous status, or null if the application doesn't exist. */
    async setStatus(id: number, status: Status, admin: Admin): Promise<Status | null> {
      return inTransaction(db, async (q) => {
        const { rows } = await q.query<{ status: Status }>("SELECT status FROM applications WHERE id = $1 FOR UPDATE", [id]);
        const from = rows[0]?.status;
        if (!from) return null;
        if (from === status) return from;
        await q.query(
          `UPDATE applications SET status = $2, status_changed_at = now(), status_changed_by = $3, updated_at = now()
            WHERE id = $1`,
          [id, status, admin.id],
        );
        await q.query(
          `INSERT INTO application_events (application_id, type, admin_id, admin_name, from_status, to_status)
           VALUES ($1, 'status', $2, $3, $4, $5)`,
          [id, admin.id, admin.name, from, status],
        );
        return from;
      });
    },

    async addNote(id: number, admin: Admin, body: string) {
      const { rowCount } = await db.query(
        `INSERT INTO application_events (application_id, type, admin_id, admin_name, body)
         SELECT id, 'note', $2, $3, $4 FROM applications WHERE id = $1`,
        [id, admin.id, admin.name, body],
      );
      return rowCount === 1;
    },

    async logKycReveal(id: number, admin: Admin) {
      await db.query(
        `INSERT INTO application_events (application_id, type, admin_id, admin_name) VALUES ($1, 'kyc_revealed', $2, $3)`,
        [id, admin.id, admin.name],
      );
    },

    /** Notes, status changes and KYC reveals, plus synthetic created/submitted entries, oldest first. */
    async history(id: number, limit = 30): Promise<ApplicationEvent[]> {
      const { rows } = await db.query<ApplicationEvent>(
        `SELECT * FROM (
           SELECT type, admin_name, from_status, to_status, body, created_at FROM application_events
            WHERE application_id = $1
           UNION ALL
           SELECT 'created', NULL, NULL, NULL, NULL, created_at FROM applications WHERE id = $1
           UNION ALL
           SELECT 'kyc_submitted', NULL, NULL, NULL, NULL, submitted_at FROM applications
            WHERE id = $1 AND submitted_at IS NOT NULL
         ) h ORDER BY created_at DESC LIMIT $2`,
        [id, limit],
      );
      return rows.reverse();
    },

    async countOthersWithEmail(id: number, email: string) {
      const { rows } = await db.query<{ n: number }>(
        "SELECT count(*)::int AS n FROM applications WHERE lower(email) = lower($2) AND id <> $1",
        [id, email],
      );
      return rows[0]!.n;
    },

    async stats() {
      const [byStatus, recent] = await Promise.all([
        db.query<{ status: Status; n: number; usd: number }>(
          "SELECT status, count(*)::int AS n, coalesce(sum(amount_requested_usd), 0)::bigint AS usd FROM applications GROUP BY status",
        ),
        db.query<{ today: number; week: number; month: number }>(
          `SELECT count(*) FILTER (WHERE submitted_at >= date_trunc('day', now()))::int AS today,
                  count(*) FILTER (WHERE submitted_at >= now() - interval '7 days')::int AS week,
                  count(*) FILTER (WHERE submitted_at >= now() - interval '30 days')::int AS month
             FROM applications`,
        ),
      ]);
      const counts = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<Status, number>;
      const requestedUsd = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<Status, number>;
      for (const r of byStatus.rows) {
        counts[r.status] = r.n;
        requestedUsd[r.status] = r.usd;
      }
      return { counts, requestedUsd, ...recent.rows[0]! };
    },

    async delete(id: number) {
      const { rowCount } = await db.query("DELETE FROM applications WHERE id = $1", [id]);
      return rowCount === 1;
    },
  };
}

export type ApplicationsRepo = ReturnType<typeof createApplicationsRepo>;
