import { InlineKeyboard } from "grammy";
import type { Application, ApplicationEvent, ApplicationSummary, FileKind, Status } from "../db/applications.ts";
import { STATUSES } from "../db/applications.ts";
import { formatUsd, trackFor } from "../../lib/validation.ts";

export const PAGE_SIZE = 8;

export const STATUS_LABEL: Record<Status, string> = {
  pending_kyc: "Incomplete",
  submitted: "New",
  in_review: "In review",
  shortlisted: "Shortlisted",
  approved: "Approved",
  rejected: "Rejected",
};

export const STATUS_ICON: Record<Status, string> = {
  pending_kyc: "⏳",
  submitted: "🆕",
  in_review: "🔎",
  shortlisted: "⭐",
  approved: "✅",
  rejected: "❌",
};

/** Statuses an admin can move an application to. */
export const ACTION_STATUSES: Status[] = ["in_review", "shortlisted", "approved", "rejected"];

const ACTION_VERB: Partial<Record<Status, string>> = {
  in_review: "Start review",
  shortlisted: "Shortlist",
  approved: "Approve",
  rejected: "Reject",
};

export const FILE_LABEL: Record<FileKind, string> = {
  selfie: "🤳 Selfie",
  cv: "📄 CV",
  nin_document: "🪪 NIN document",
};

export const statusText = (s: Status) => `${STATUS_ICON[s]} ${STATUS_LABEL[s]}`;
export const filterText = (f: Status | "all") => (f === "all" ? "📋 All applications" : statusText(f));

export function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function createFormatter(timeZone: string) {
  const dateTime = new Intl.DateTimeFormat("en-GB", { timeZone, dateStyle: "medium", timeStyle: "short" });
  const shortDate = new Intl.DateTimeFormat("en-GB", { timeZone, day: "numeric", month: "short" });
  return { dateTime: (d: Date) => dateTime.format(d), shortDate: (d: Date) => shortDate.format(d) };
}
export type Formatter = ReturnType<typeof createFormatter>;

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

const fullName = (a: { first_name: string; last_name: string }) => `${a.first_name} ${a.last_name}`;

/** 50000 -> "$50K", 1250 -> "$1.3K" — short enough for a list button. */
export function shortUsd(amount: number) {
  if (amount >= 1_000_000) return `$${Number((amount / 1_000_000).toFixed(1))}M`;
  if (amount >= 1_000) return `$${Number((amount / 1_000).toFixed(1))}K`;
  return `$${amount}`;
}

const listLabel = (a: ApplicationSummary, fmt: Formatter) =>
  [`${STATUS_ICON[a.status]} #${a.id}`, fullName(a), a.amount_requested_usd ? shortUsd(a.amount_requested_usd) : null, fmt.shortDate(a.created_at)]
    .filter(Boolean)
    .join(" · ");

// ---------------------------------------------------------------- menu

export function menuView(counts: Record<Status, number>) {
  const total = STATUSES.reduce((sum, s) => sum + counts[s], 0);
  const btn = (s: Status) => InlineKeyboard.text(`${STATUS_ICON[s]} ${STATUS_LABEL[s]} (${counts[s]})`, `list:${s}:0`);
  const text =
    `<b>Gold Truck Grants · Admin</b>\n\n` +
    (counts.submitted
      ? `You have <b>${counts.submitted}</b> new application${counts.submitted === 1 ? "" : "s"} waiting.`
      : "No new applications waiting.");
  const keyboard = InlineKeyboard.from([
    [btn("submitted"), btn("in_review")],
    [btn("shortlisted"), btn("approved")],
    [btn("rejected"), btn("pending_kyc")],
    [InlineKeyboard.text(`📋 All (${total})`, "list:all:0"), InlineKeyboard.text("📊 Stats", "stats")],
    [InlineKeyboard.text("🔍 Search", "search")],
  ]);
  return { text, keyboard };
}

// ---------------------------------------------------------------- lists

export function listView(
  filter: Status | "all",
  page: number,
  rows: ApplicationSummary[],
  total: number,
  fmt: Formatter,
) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const kb = new InlineKeyboard();
  for (const a of rows) {
    kb.text(listLabel(a, fmt), `app:${a.id}`).row();
  }
  if (pages > 1) {
    kb.text(page > 0 ? "‹ Prev" : " ", page > 0 ? `list:${filter}:${page - 1}` : "noop");
    kb.text(`${page + 1} / ${pages}`, "noop");
    kb.text(page < pages - 1 ? "Next ›" : " ", page < pages - 1 ? `list:${filter}:${page + 1}` : "noop");
    kb.row();
  }
  kb.text("« Menu", "menu");

  const text = total
    ? `<b>${filterText(filter)}</b> · ${total} total\nTap an application to open it.`
    : `<b>${filterText(filter)}</b>\nNothing here yet.`;
  return { text, keyboard: kb };
}

export function searchResultsView(query: string, rows: ApplicationSummary[], fmt: Formatter) {
  const kb = new InlineKeyboard();
  for (const a of rows) {
    kb.text(listLabel(a, fmt), `app:${a.id}`).row();
  }
  kb.text("🔍 New search", "search").text("« Menu", "menu");
  const text = rows.length
    ? `<b>Results for “${escapeHtml(query)}”</b> · ${rows.length}${rows.length === 20 ? "+" : ""}`
    : `No applications match “${escapeHtml(query)}”.`;
  return { text, keyboard: kb };
}

// ---------------------------------------------------------------- detail

export function applicationView(
  app: Application,
  kyc: { nin: string; bvn: string } | null,
  duplicates: number,
  fmt: Formatter,
) {
  const lines = [
    `<b>Application #${app.id}</b> · ${statusText(app.status)}`,
    "",
    `👤 <b>${escapeHtml(fullName(app))}</b>`,
    `✉️ ${escapeHtml(app.email)}`,
    `📞 ${escapeHtml(app.phone)}`,
    app.amount_requested_usd
      ? `💵 <b>${formatUsd(app.amount_requested_usd)}</b> requested · ${trackFor(app.amount_requested_usd)} track`
      : "💵 <i>No amount given (applied before the field existed)</i>",
  ];

  if (kyc) {
    lines.push(`🆔 NIN <code>${kyc.nin}</code>`, `🏦 BVN <code>${kyc.bvn}</code>`);
  } else {
    lines.push("🆔 <i>Identity details not submitted yet</i>");
  }

  if (app.files.length) {
    const files = app.files.map((f) => `${FILE_LABEL[f.kind].split(" ").slice(1).join(" ")} (${formatBytes(f.size_bytes)})`);
    lines.push(`📎 ${files.join(", ")}`);
  }

  lines.push("", `🕒 Started ${fmt.dateTime(app.created_at)}`);
  if (app.submitted_at) lines.push(`📨 Submitted ${fmt.dateTime(app.submitted_at)}`);
  if (app.status_changed_at) {
    const by = app.status_changed_by_name ? ` by ${escapeHtml(app.status_changed_by_name)}` : "";
    lines.push(`🏷 ${STATUS_LABEL[app.status]}${by} · ${fmt.dateTime(app.status_changed_at)}`);
  }
  if (app.note_count) lines.push(`📝 ${app.note_count} note${app.note_count === 1 ? "" : "s"}`);
  if (duplicates) {
    lines.push("", `⚠️ ${duplicates} ${duplicates === 1 ? "other application uses" : "other applications use"} this email.`);
  }

  return { text: lines.join("\n"), keyboard: applicationKeyboard(app) };
}

export function applicationKeyboard(app: Application) {
  const kb = new InlineKeyboard();

  for (const f of app.files) kb.text(FILE_LABEL[f.kind], `file:${app.id}:${f.kind}`);
  if (app.files.length) kb.row();
  if (app.nin_encrypted) kb.text("🔓 Reveal NIN / BVN", `kyc:${app.id}`).row();

  const actions = ACTION_STATUSES.filter((s) => s !== app.status);
  actions.forEach((s, i) => {
    kb.text(`${STATUS_ICON[s]} ${ACTION_VERB[s]}`, `set:${app.id}:${s}`);
    if (i % 2 === 1) kb.row();
  });
  if (actions.length % 2 === 1) kb.row();

  kb.text("📝 Add note", `note:${app.id}`).text("🗒 History", `hist:${app.id}`).row();
  kb.text("🔄 Refresh", `app:${app.id}`).text("🗑 Delete", `del:${app.id}`).row();
  kb.text(`« ${STATUS_LABEL[app.status]}`, `list:${app.status}:0`).text("« Menu", "menu");
  return kb;
}

export function deleteConfirmView(app: Application) {
  return {
    text:
      `<b>Delete application #${app.id}?</b>\n\n` +
      `${escapeHtml(fullName(app))} — this permanently removes their details, uploaded files, notes and history. ` +
      `It cannot be undone.`,
    keyboard: new InlineKeyboard().text("🗑 Yes, delete it", `delok:${app.id}`).text("Cancel", `app:${app.id}`),
  };
}

// ---------------------------------------------------------------- history & stats

export function historyView(appId: number, events: ApplicationEvent[], fmt: Formatter) {
  const title = `<b>History · application #${appId}</b>`;
  const lines: string[] = [];
  for (const e of events) {
    const when = `<i>${fmt.dateTime(e.created_at)}</i>`;
    const who = e.admin_name ? escapeHtml(e.admin_name) : "";
    switch (e.type) {
      case "created":
        lines.push(`${when}\n• Application started`);
        break;
      case "kyc_submitted":
        lines.push(`${when}\n• Identity details submitted`);
        break;
      case "status":
        lines.push(
          `${when}\n• ${who} moved it ${e.from_status ? `from ${STATUS_LABEL[e.from_status]} ` : ""}to <b>${STATUS_LABEL[e.to_status!]}</b>`,
        );
        break;
      case "note":
        lines.push(`${when}\n📝 <b>${who}</b>: ${escapeHtml(e.body ?? "")}`);
        break;
      case "kyc_revealed":
        lines.push(`${when}\n• ${who} viewed NIN / BVN`);
        break;
    }
  }
  // Telegram's limit is 4096 characters: drop the oldest whole entries until it fits.
  let dropped = false;
  while (lines.length > 1 && [title, ...lines].join("\n\n").length > 3900) {
    lines.shift();
    dropped = true;
  }
  const text = [title, ...(dropped ? ["<i>…older entries hidden</i>"] : []), ...lines].join("\n\n");

  return {
    text,
    keyboard: new InlineKeyboard().text("📝 Add note", `note:${appId}`).text("« Back", `app:${appId}`),
  };
}

export function statsView(stats: {
  counts: Record<Status, number>;
  requestedUsd: Record<Status, number>;
  today: number;
  week: number;
  month: number;
}) {
  const { counts, requestedUsd } = stats;
  const pipelineUsd = (["submitted", "in_review", "shortlisted"] as const).reduce((n, s) => n + requestedUsd[s], 0);
  const complete = STATUSES.filter((s) => s !== "pending_kyc").reduce((n, s) => n + counts[s], 0);
  const decided = counts.approved + counts.rejected;
  const lines = [
    "<b>📊 Application stats</b>",
    "",
    `Submitted today: <b>${stats.today}</b>`,
    `Last 7 days: <b>${stats.week}</b>`,
    `Last 30 days: <b>${stats.month}</b>`,
    "",
    ...STATUSES.map((s) => `${statusText(s)}: <b>${counts[s]}</b>`),
    "",
    `Completed applications: <b>${complete}</b>`,
    `Requested, still open: <b>${formatUsd(pipelineUsd)}</b>`,
    `Requested by approved applicants: <b>${formatUsd(requestedUsd.approved)}</b>`,
    decided ? `Approval rate (of decided): <b>${Math.round((counts.approved / decided) * 100)}%</b>` : "",
  ].filter((l, i, arr) => l !== "" || arr[i - 1] !== "");
  return { text: lines.join("\n").trim(), keyboard: new InlineKeyboard().text("🔄 Refresh", "stats").text("« Menu", "menu") };
}
