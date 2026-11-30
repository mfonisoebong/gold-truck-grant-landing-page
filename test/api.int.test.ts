import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApplicationsRepo } from "../src/server/db/applications.ts";
import { migrate } from "../src/server/db/migrate.ts";
import { createPool, type Db } from "../src/server/db/pool.ts";
import { createStateRepo } from "../src/server/db/state.ts";
import { handleCreateApplication, handleSubmitKyc, type IntakeDeps } from "../src/server/intake.ts";
import { decrypt } from "../src/server/lib/crypto.ts";
import { applicationForm, EXE, file, kycForm } from "./fixtures.ts";

// Runs against a real, disposable database: TEST_DATABASE_URL=postgres://… pnpm test
// Every table is truncated, so never point this at real data.
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("intake + repositories (Postgres)", () => {
  let db: Db;
  let deps: IntakeDeps;
  let repo: ReturnType<typeof createApplicationsRepo>;
  let state: ReturnType<typeof createStateRepo>;
  const key = randomBytes(32);
  const submitted: number[] = [];
  const admin = { id: 42, name: "@ops" };

  beforeAll(async () => {
    db = createPool(url!);
    await migrate(db, () => {});
    repo = createApplicationsRepo(db);
    state = createStateRepo(db);
    deps = { repo, state, encryptionKey: key, onSubmitted: (id) => submitted.push(id) };
  });

  afterAll(async () => db?.end());

  beforeEach(async () => {
    await db.query("TRUNCATE applications, rate_limits, bot_prompts, bot_scheduled_deletions RESTART IDENTITY CASCADE");
    submitted.length = 0;
  });

  // Each test gets its own IP so the rate limiter doesn't interfere.
  let ip = 0;
  const req = (body: FormData, ipAddr = `10.0.0.${++ip}`, headers: Record<string, string> = {}) =>
    new Request("http://localhost/api", { method: "POST", body, headers: { "x-forwarded-for": ipAddr, ...headers } });
  const create = (body: FormData, ipAddr?: string) => handleCreateApplication(req(body, ipAddr), deps);
  const kyc = (id: string, body: FormData) => handleSubmitKyc(req(body), id, deps);

  async function apply() {
    const res = await create(applicationForm());
    expect(res.status).toBe(201);
    return (await res.json()) as { id: string; kycToken: string };
  }

  it("runs the full two-step flow and stores KYC encrypted", async () => {
    const { id, kycToken } = await apply();
    expect((await kyc(id, kycForm(kycToken))).status).toBe(200);

    expect(submitted).toEqual([1]);
    const stored = await repo.get(1);
    expect(stored).toMatchObject({ status: "submitted", email: "adaeze@startup.com", phone: "+2348031234567", amount_requested_usd: 50_000 });
    expect(stored!.files.map((f) => f.kind).sort()).toEqual(["cv", "nin_document", "selfie"]);
    expect(stored!.nin_encrypted).not.toContain("12345678901");
    expect(decrypt(stored!.nin_encrypted!, key)).toBe("12345678901");
    expect(decrypt(stored!.bvn_encrypted!, key)).toBe("22345678901");
  });

  it("leaves step-1-only applications as incomplete without notifying", async () => {
    await apply();
    expect((await repo.get(1))!.status).toBe("pending_kyc");
    expect(submitted).toEqual([]);
  });

  it("returns field errors for invalid input", async () => {
    const res = await create(applicationForm({ email: "bad", selfie: file(EXE, "x.jpg", "image/jpeg") }));
    expect(res.status).toBe(400);
    const body = (await res.json()) as { errors: Record<string, string> };
    expect(Object.keys(body.errors).sort()).toEqual(["email", "selfie"]);
  });

  it("rejects an out-of-range amount", async () => {
    const res = await create(applicationForm({ amount: "500000" }));
    expect(res.status).toBe(400);
    expect(((await res.json()) as { errors: Record<string, string> }).errors.amount).toMatch(/400,000/);
  });

  it("rejects oversized requests before reading them", async () => {
    const res = await handleCreateApplication(req(applicationForm(), "10.8.8.8", { "content-length": String(5 * 1024 * 1024) }), deps);
    expect(res.status).toBe(413);
  });

  it("refuses KYC with a wrong token, and a second KYC submission", async () => {
    const { id, kycToken } = await apply();
    expect((await kyc(id, kycForm("wrong-token"))).status).toBe(404);
    expect((await kyc("not-a-uuid", kycForm(kycToken))).status).toBe(404);
    expect((await kyc(id, kycForm(kycToken))).status).toBe(200);
    // Token is single-use: it's cleared once KYC is attached.
    expect((await kyc(id, kycForm(kycToken))).status).toBe(404);
  });

  it("rate-limits by client IP, across instances (stored in Postgres)", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 21; i++) statuses.push((await create(applicationForm({ email: "x" }), "10.9.9.9")).status);
    expect(statuses.slice(0, 20).every((s) => s === 400)).toBe(true);
    expect(statuses[20]).toBe(429);
    // A different IP is unaffected.
    expect((await create(applicationForm({ email: "x" }), "10.9.9.10")).status).toBe(400);
  });

  it("restarts the rate-limit window once it has passed", async () => {
    for (let i = 0; i < 3; i++) await state.hit("k", 2, 60);
    expect((await state.hit("k", 2, 60)).allowed).toBe(false);
    await db.query("UPDATE rate_limits SET window_started_at = now() - interval '2 minutes' WHERE key = 'k'");
    expect((await state.hit("k", 2, 60)).allowed).toBe(true);
  });

  it("stores bot prompts per chat, single-use and expiring", async () => {
    await apply();
    await state.setPrompt(7, { kind: "note", appId: 1 });
    expect(await state.takePrompt(7)).toEqual({ kind: "note", appId: 1 });
    expect(await state.takePrompt(7)).toBeNull();

    await state.setPrompt(7, { kind: "search" });
    await db.query("UPDATE bot_prompts SET expires_at = now() - interval '1 second'");
    expect(await state.takePrompt(7)).toBeNull();

    await state.setPrompt(8, { kind: "search" });
    expect(await state.clearPrompt(8)).toBe(true);
    expect(await state.clearPrompt(8)).toBe(false);
  });

  it("hands out each due message deletion exactly once", async () => {
    await state.scheduleDeletion(7, 100, 0);
    await state.scheduleDeletion(7, 101, 3600);
    const [a, b] = await Promise.all([state.claimDueDeletions(), state.claimDueDeletions()]);
    expect([...a, ...b]).toEqual([{ chat_id: 7, message_id: 100 }]);
  });

  it("tracks status changes, notes and history", async () => {
    const { id, kycToken } = await apply();
    await kyc(id, kycForm(kycToken));

    expect(await repo.setStatus(1, "in_review", admin)).toBe("submitted");
    expect(await repo.setStatus(1, "approved", admin)).toBe("in_review");
    expect(await repo.setStatus(999, "approved", admin)).toBeNull();
    expect(await repo.addNote(1, admin, "Strong founder")).toBe(true);
    expect(await repo.addNote(999, admin, "nope")).toBe(false);

    expect(await repo.get(1)).toMatchObject({ status: "approved", status_changed_by_name: "@ops", note_count: 1 });
    expect((await repo.history(1)).map((h) => h.type)).toEqual(["created", "kyc_submitted", "status", "status", "note"]);

    const stats = await repo.stats();
    expect(stats.counts.approved).toBe(1);
    expect(stats.requestedUsd.approved).toBe(50_000);
    expect(stats.week).toBe(1);
  });

  it("lists, searches and deletes", async () => {
    await apply();
    await create(applicationForm({ firstName: "Tunde", email: "tunde@x.io", phone: "+2349051234567" }));

    const { rows, total } = await repo.list("pending_kyc", 10, 0);
    expect(total).toBe(2);
    expect(rows[0]!.first_name).toBe("Tunde"); // newest first

    expect((await repo.search("tunde")).map((r) => r.id)).toEqual([2]);
    expect((await repo.search("0905 123")).map((r) => r.id)).toEqual([2]);
    expect((await repo.search("startup.com")).map((r) => r.id)).toEqual([1]);
    expect(await repo.search("100%_")).toEqual([]);

    expect(await repo.countOthersWithEmail(2, "ADAEZE@startup.com")).toBe(1);
    expect(await repo.delete(1)).toBe(true);
    expect(await repo.get(1)).toBeNull();
    expect(await repo.getFile(1, "selfie")).toBeNull();
  });
});
