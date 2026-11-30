import { describe, expect, it } from "vitest";
import type { Application, ApplicationEvent } from "../src/server/db/applications.ts";
import { applicationView, createFormatter, historyView, listView, menuView, shortUsd, statsView } from "../src/server/bot/views.ts";

const fmt = createFormatter("Africa/Lagos");

const app: Application = {
  id: 12,
  public_id: "00000000-0000-0000-0000-000000000000",
  first_name: "Ada <b>",
  last_name: "Okafor",
  email: "ada@startup.com",
  phone: "+2348031234567",
  status: "submitted",
  amount_requested_usd: 75_000,
  nin_encrypted: "x",
  bvn_encrypted: "y",
  kyc_consent_at: new Date(),
  submitted_at: new Date("2026-11-30T13:00:00Z"),
  status_changed_at: null,
  status_changed_by: null,
  status_changed_by_name: null,
  created_at: new Date("2026-11-30T12:00:00Z"),
  files: [
    { kind: "cv", filename: "cv.pdf", mime_type: "application/pdf", size_bytes: 300_000 },
    { kind: "selfie", filename: "me.jpg", mime_type: "image/jpeg", size_bytes: 1_200_000 },
  ],
  note_count: 2,
};

const callbacks = (kb: { inline_keyboard: object[][] }) =>
  kb.inline_keyboard.flat().map((b) => ("callback_data" in b ? String(b.callback_data) : undefined));

describe("views", () => {
  it("escapes applicant input and shows masked KYC", () => {
    const { text } = applicationView(app, { nin: "•••••••8901", bvn: "•••••••1234" }, 1, fmt);
    expect(text).toContain("Ada &lt;b&gt; Okafor");
    expect(text).toContain("•••••••8901");
    expect(text).toContain("1 other application uses this email");
    expect(text).toContain("14:00"); // 13:00 UTC shown in Lagos time (WAT, UTC+1)
  });

  it("shows the requested amount and its track, and copes with older applications without one", () => {
    expect(applicationView(app, null, 0, fmt).text).toContain("<b>$75,000</b> requested · Ignition track");
    expect(applicationView({ ...app, amount_requested_usd: null }, null, 0, fmt).text).toContain("No amount given");
  });

  it("puts a short amount on list buttons", () => {
    const labels = listView("all", 0, [app, { ...app, id: 13, amount_requested_usd: null }], 2, fmt).keyboard.inline_keyboard
      .flat()
      .map((b) => b.text);
    expect(labels[0]).toMatch(/^🆕 #12 · Ada <b> Okafor · \$75K · /);
    expect(labels[1]).not.toContain("$");
    expect([shortUsd(2_000), shortUsd(150_500), shortUsd(400_000)]).toEqual(["$2K", "$150.5K", "$400K"]);
  });

  it("totals requested dollars in stats", () => {
    const zero = { pending_kyc: 0, submitted: 0, in_review: 0, shortlisted: 0, approved: 0, rejected: 0 };
    const { text } = statsView({
      counts: { ...zero, submitted: 2, approved: 1 },
      requestedUsd: { ...zero, submitted: 60_000, in_review: 40_000, approved: 250_000, rejected: 9_000 },
      today: 0,
      week: 0,
      month: 0,
    });
    expect(text).toContain("Requested, still open: <b>$100,000</b>");
    expect(text).toContain("Requested by approved applicants: <b>$250,000</b>");
  });

  it("offers every status except the current one, and all file buttons", () => {
    const data = callbacks(applicationView(app, null, 0, fmt).keyboard);
    expect(data).toEqual(
      expect.arrayContaining(["file:12:cv", "file:12:selfie", "kyc:12", "set:12:in_review", "set:12:approved", "note:12", "hist:12", "del:12"]),
    );
    const approved = callbacks(applicationView({ ...app, status: "approved" }, null, 0, fmt).keyboard);
    expect(approved).not.toContain("set:12:approved");
    expect(approved).toContain("set:12:rejected");
  });

  it("keeps every callback within Telegram's 64-byte limit", () => {
    const big = { ...app, id: 9_999_999_999 };
    for (const d of callbacks(applicationView(big, null, 0, fmt).keyboard)) {
      expect(Buffer.byteLength(d ?? "")).toBeLessThanOrEqual(64);
    }
  });

  it("paginates lists", () => {
    const { keyboard } = listView("submitted", 1, [app], 20, fmt);
    expect(callbacks(keyboard)).toEqual(expect.arrayContaining(["app:12", "list:submitted:0", "list:submitted:2", "menu"]));
  });

  it("shows counts on the menu", () => {
    const { text } = menuView({ pending_kyc: 1, submitted: 3, in_review: 0, shortlisted: 0, approved: 0, rejected: 0 });
    expect(text).toContain("<b>3</b> new applications");
  });

  it("trims long histories to fit a Telegram message", () => {
    const note: ApplicationEvent = {
      type: "note",
      admin_name: "@ops",
      from_status: null,
      to_status: null,
      body: "x".repeat(900),
      created_at: new Date(),
    };
    const { text } = historyView(12, Array.from({ length: 10 }, () => note), fmt);
    expect(text.length).toBeLessThan(4096);
    expect(text).toContain("older entries hidden");
  });
});
