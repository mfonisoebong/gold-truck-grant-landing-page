import { Bot, GrammyError, InputFile, type Context, type InlineKeyboard } from "grammy";
import { isFileKind, isStatus, type Admin, type ApplicationsRepo } from "../db/applications.ts";
import type { StateRepo } from "../db/state.ts";
import { decrypt, mask } from "../lib/crypto.ts";
import {
  applicationView,
  createFormatter,
  deleteConfirmView,
  escapeHtml,
  FILE_LABEL,
  historyView,
  listView,
  menuView,
  PAGE_SIZE,
  searchResultsView,
  STATUS_LABEL,
  statsView,
} from "./views.ts";

export type BotDeps = {
  token: string;
  adminIds: number[];
  repo: ApplicationsRepo;
  state: StateRepo;
  encryptionKey: Buffer;
  timeZone: string;
  /**
   * Runs work after the current update has been answered. On Vercel this is
   * Next's `after()`, which keeps the function alive until the work finishes.
   */
  defer: (task: () => Promise<void>) => void;
};

const MAX_NOTE_LENGTH = 1000;
export const KYC_MESSAGE_TTL_SECONDS = 60;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function createBot(deps: BotDeps) {
  const bot = new Bot(deps.token);
  const { repo, state } = deps;
  const fmt = createFormatter(deps.timeZone);
  const admins = new Set(deps.adminIds);

  const adminOf = (ctx: Context): Admin => {
    const u = ctx.from!;
    return { id: u.id, name: u.username ? `@${u.username}` : [u.first_name, u.last_name].filter(Boolean).join(" ") };
  };

  /** Edits the message a button lives on, or sends a new one for commands. */
  const show = async (ctx: Context, view: { text: string; keyboard: InlineKeyboard }) => {
    const opts = { parse_mode: "HTML" as const, reply_markup: view.keyboard, link_preview_options: { is_disabled: true } };
    if (ctx.callbackQuery?.message) {
      try {
        await ctx.editMessageText(view.text, opts);
        return;
      } catch (err) {
        if (err instanceof GrammyError && err.description.includes("message is not modified")) return;
        // Message too old or not text (e.g. a photo): fall through and send a fresh one.
        if (!(err instanceof GrammyError)) throw err;
      }
    }
    await ctx.reply(view.text, opts);
  };

  const decryptKyc = (enc: { nin_encrypted: string | null; bvn_encrypted: string | null }) => {
    if (!enc.nin_encrypted || !enc.bvn_encrypted) return null;
    try {
      return { nin: decrypt(enc.nin_encrypted, deps.encryptionKey), bvn: decrypt(enc.bvn_encrypted, deps.encryptionKey) };
    } catch (err) {
      console.error("[bot] could not decrypt KYC data — has ENCRYPTION_KEY changed?", err);
      return { nin: "⚠️ unreadable", bvn: "⚠️ unreadable" };
    }
  };

  const renderApplication = async (id: number) => {
    const app = await repo.get(id);
    if (!app) return null;
    const kyc = decryptKyc(app);
    const masked = kyc && {
      nin: kyc.nin.startsWith("⚠️") ? kyc.nin : mask(kyc.nin),
      bvn: kyc.bvn.startsWith("⚠️") ? kyc.bvn : mask(kyc.bvn),
    };
    return { app, view: applicationView(app, masked, await repo.countOthersWithEmail(app.id, app.email), fmt) };
  };

  const showApplication = async (ctx: Context, id: number) => {
    const rendered = await renderApplication(id);
    if (!rendered) return ctx.reply(`Application #${id} doesn't exist (it may have been deleted).`);
    await show(ctx, rendered.view);
  };

  const showMenu = async (ctx: Context) => show(ctx, menuView((await repo.stats()).counts));

  const showList = async (ctx: Context, filter: string, page: number) => {
    const f = filter === "all" || isStatus(filter) ? filter : "all";
    const { rows, total } = await repo.list(f, PAGE_SIZE, page * PAGE_SIZE);
    // The page may have emptied (e.g. after status changes); step back to the last real one.
    if (!rows.length && page > 0) return showList(ctx, f, Math.max(0, Math.ceil(total / PAGE_SIZE) - 1));
    await show(ctx, listView(f, page, rows, total, fmt));
  };

  const runSearch = async (ctx: Context, query: string) => {
    const q = query.trim().slice(0, 100);
    if (q.length < 2) return ctx.reply("Search needs at least 2 characters — a name, email or phone number.");
    await show(ctx, searchResultsView(q, await repo.search(q), fmt));
  };

  const askSearch = async (ctx: Context) => {
    await state.setPrompt(ctx.chat!.id, { kind: "search" });
    await ctx.reply("What should I search for? Send a name, email or phone number.", {
      reply_markup: { force_reply: true, input_field_placeholder: "Name, email or phone" },
    });
  };

  const parseId = (s: string | undefined) => {
    const n = Number(s?.replace(/^#/, ""));
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  };

  /** Deletes any revealed-KYC messages whose time is up. */
  const sweepDueDeletions = async () => {
    for (const { chat_id, message_id } of await state.claimDueDeletions()) {
      await bot.api.deleteMessage(chat_id, message_id).catch(() => {});
    }
  };

  // ---------------------------------------------------------------- housekeeping & access control

  bot.use(async (ctx, next) => {
    // Any activity is a chance to clean up overdue KYC messages, in case a
    // scheduled deletion was cut short.
    deps.defer(() => sweepDueDeletions().catch((err) => console.error("[bot] deletion sweep failed", err)));
    await next();
  });

  bot.use(async (ctx, next) => {
    if (ctx.from && admins.has(ctx.from.id)) return next();
    if (ctx.callbackQuery) return ctx.answerCallbackQuery({ text: "You're not authorised to use this bot." });
    if (ctx.chat?.type === "private" && ctx.message) {
      await ctx.reply(
        "This bot is for Gold Truck Foundation staff only.\n\n" +
          `If you should have access, ask an administrator to add your Telegram ID: <code>${ctx.from?.id}</code>`,
        { parse_mode: "HTML" },
      );
    }
  });

  // ---------------------------------------------------------------- commands

  bot.command(["start", "menu"], async (ctx) => {
    await state.clearPrompt(ctx.chat.id);
    await showMenu(ctx);
  });

  bot.command("help", (ctx) =>
    ctx.reply(
      [
        "<b>Commands</b>",
        "/menu — dashboard with counts per status",
        "/new — new applications waiting for review",
        "/list <code>[status]</code> — list by status: new, review, shortlisted, approved, rejected, incomplete, all",
        "/view <code>&lt;id&gt;</code> — open an application, e.g. <code>/view 12</code>",
        "/search <code>&lt;text&gt;</code> — find by name, email or phone",
        "/stats — numbers at a glance",
        "/cancel — cancel a pending note or search",
        "",
        "You'll get a message here whenever a new application is submitted.",
      ].join("\n"),
      { parse_mode: "HTML" },
    ),
  );

  bot.command("new", (ctx) => showList(ctx, "submitted", 0));

  const LIST_ALIASES: Record<string, string> = {
    new: "submitted",
    review: "in_review",
    reviewing: "in_review",
    shortlist: "shortlisted",
    incomplete: "pending_kyc",
    pending: "pending_kyc",
  };
  bot.command("list", async (ctx) => {
    const arg = ctx.match.trim().toLowerCase().replace(/\s+/g, "_");
    const filter = LIST_ALIASES[arg] ?? (arg || "all");
    if (filter !== "all" && !isStatus(filter)) {
      return ctx.reply("Unknown status. Try: new, review, shortlisted, approved, rejected, incomplete or all.");
    }
    await showList(ctx, filter, 0);
  });

  bot.command(["view", "app"], async (ctx) => {
    const id = parseId(ctx.match.trim());
    if (!id) return ctx.reply("Usage: /view <id> — for example /view 12");
    await showApplication(ctx, id);
  });

  bot.command("search", async (ctx) => (ctx.match.trim() ? runSearch(ctx, ctx.match) : askSearch(ctx)));

  bot.command("stats", async (ctx) => show(ctx, statsView(await repo.stats())));

  bot.command("cancel", async (ctx) => {
    const had = await state.clearPrompt(ctx.chat.id);
    await ctx.reply(had ? "Cancelled." : "Nothing to cancel.");
  });

  // ---------------------------------------------------------------- buttons

  bot.callbackQuery("noop", (ctx) => ctx.answerCallbackQuery());

  bot.callbackQuery("menu", async (ctx) => {
    await ctx.answerCallbackQuery();
    await showMenu(ctx);
  });

  bot.callbackQuery("stats", async (ctx) => {
    await ctx.answerCallbackQuery();
    await show(ctx, statsView(await repo.stats()));
  });

  bot.callbackQuery("search", async (ctx) => {
    await ctx.answerCallbackQuery();
    await askSearch(ctx);
  });

  bot.callbackQuery(/^list:(\w+):(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    await showList(ctx, ctx.match[1]!, Number(ctx.match[2]));
  });

  bot.callbackQuery(/^app:(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    await showApplication(ctx, Number(ctx.match[1]));
  });

  bot.callbackQuery(/^set:(\d+):(\w+)$/, async (ctx) => {
    const id = Number(ctx.match[1]);
    const status = ctx.match[2]!;
    if (!isStatus(status)) return ctx.answerCallbackQuery();
    const previous = await repo.setStatus(id, status, adminOf(ctx));
    if (previous === null) return ctx.answerCallbackQuery({ text: "That application no longer exists.", show_alert: true });
    await ctx.answerCallbackQuery({
      text: previous === status ? `Already ${STATUS_LABEL[status]}` : `Marked as ${STATUS_LABEL[status]}`,
    });
    await showApplication(ctx, id);
  });

  bot.callbackQuery(/^file:(\d+):(\w+)$/, async (ctx) => {
    const id = Number(ctx.match[1]);
    const kind = ctx.match[2]!;
    if (!isFileKind(kind)) return ctx.answerCallbackQuery();
    const file = await repo.getFile(id, kind);
    if (!file) return ctx.answerCallbackQuery({ text: "File not found.", show_alert: true });
    await ctx.answerCallbackQuery({ text: "Sending…" });

    const caption = `${FILE_LABEL[kind]} · application #${id}`;
    const input = () => new InputFile(file.data, file.filename);
    await ctx.replyWithChatAction(kind === "cv" ? "upload_document" : "upload_photo");
    // Photos show inline; Telegram rejects some (e.g. WebP, extreme sizes) so fall back to a document.
    if (file.mime_type === "image/jpeg" || file.mime_type === "image/png") {
      try {
        await ctx.replyWithPhoto(input(), { caption });
        return;
      } catch (err) {
        if (!(err instanceof GrammyError)) throw err;
      }
    }
    await ctx.replyWithDocument(input(), { caption });
  });

  bot.callbackQuery(/^kyc:(\d+)$/, async (ctx) => {
    const id = Number(ctx.match[1]);
    const app = await repo.get(id);
    const kyc = app && decryptKyc(app);
    if (!app || !kyc) return ctx.answerCallbackQuery({ text: "No identity details on file.", show_alert: true });
    await ctx.answerCallbackQuery();
    await repo.logKycReveal(id, adminOf(ctx));

    const sent = await ctx.reply(
      `🔓 <b>Identity details · #${id}</b>\n${escapeHtml(app.first_name)} ${escapeHtml(app.last_name)}\n\n` +
        `NIN: <code>${kyc.nin}</code>\nBVN: <code>${kyc.bvn}</code>\n\n` +
        `<i>This message deletes itself in ${KYC_MESSAGE_TTL_SECONDS} seconds. Access has been logged.</i>`,
      { parse_mode: "HTML", protect_content: true },
    );
    // Recorded in the database first, so it still gets deleted if the wait below is cut short.
    await state.scheduleDeletion(sent.chat.id, sent.message_id, KYC_MESSAGE_TTL_SECONDS);
    deps.defer(async () => {
      await sleep(KYC_MESSAGE_TTL_SECONDS * 1000);
      await sweepDueDeletions();
    });
  });

  bot.callbackQuery(/^note:(\d+)$/, async (ctx) => {
    const id = Number(ctx.match[1]);
    await ctx.answerCallbackQuery();
    await state.setPrompt(ctx.chat!.id, { kind: "note", appId: id });
    await ctx.reply(`📝 Send your note for application #${id}. /cancel to stop.`, {
      reply_markup: { force_reply: true, input_field_placeholder: `Note for #${id}` },
    });
  });

  bot.callbackQuery(/^hist:(\d+)$/, async (ctx) => {
    const id = Number(ctx.match[1]);
    await ctx.answerCallbackQuery();
    await show(ctx, historyView(id, await repo.history(id), fmt));
  });

  bot.callbackQuery(/^del:(\d+)$/, async (ctx) => {
    const app = await repo.get(Number(ctx.match[1]));
    if (!app) return ctx.answerCallbackQuery({ text: "Already deleted.", show_alert: true });
    await ctx.answerCallbackQuery();
    await show(ctx, deleteConfirmView(app));
  });

  bot.callbackQuery(/^delok:(\d+)$/, async (ctx) => {
    const id = Number(ctx.match[1]);
    const deleted = await repo.delete(id);
    await ctx.answerCallbackQuery({ text: deleted ? `Application #${id} deleted` : "Already deleted." });
    console.log(`[bot] application #${id} deleted by ${adminOf(ctx).name} (${ctx.from.id})`);
    await showMenu(ctx);
  });

  // Unknown or stale buttons (e.g. from an older version of the bot).
  bot.on("callback_query:data", (ctx) => ctx.answerCallbackQuery({ text: "That button has expired. Try /menu." }));

  // ---------------------------------------------------------------- free text (note / search replies)

  bot.on("message:text", async (ctx) => {
    const prompt = await state.takePrompt(ctx.chat.id);
    if (!prompt) {
      // A bare number is treated as "open that application".
      const id = parseId(ctx.message.text.trim());
      if (id) return showApplication(ctx, id);
      return ctx.reply("Use /menu to browse applications or /help to see all commands.");
    }

    if (prompt.kind === "search") return runSearch(ctx, ctx.message.text);

    const body = ctx.message.text.trim();
    if (body.length > MAX_NOTE_LENGTH) {
      await state.setPrompt(ctx.chat.id, prompt);
      return ctx.reply(`That note is ${body.length} characters; please keep it under ${MAX_NOTE_LENGTH}.`);
    }
    const saved = await repo.addNote(prompt.appId, adminOf(ctx), body);
    if (!saved) return ctx.reply(`Application #${prompt.appId} no longer exists.`);
    await ctx.reply(`✅ Note added to application #${prompt.appId}.`);
    await showApplication(ctx, prompt.appId);
  });

  bot.catch((err) => {
    console.error(`[bot] error handling update ${err.ctx.update.update_id}`, err.error);
    err.ctx.reply("Sorry, something went wrong. Please try again.").catch(() => {});
  });

  // ---------------------------------------------------------------- notifications

  /** Sends a newly submitted application to every admin. */
  async function notifyNewApplication(id: number) {
    const rendered = await renderApplication(id);
    if (!rendered) return;
    const text = `🔔 <b>New grant application</b>\n\n${rendered.view.text}`;
    await Promise.all(
      [...admins].map((adminId) =>
        bot.api
          .sendMessage(adminId, text, {
            parse_mode: "HTML",
            reply_markup: rendered.view.keyboard,
            link_preview_options: { is_disabled: true },
          })
          .catch((err) =>
            console.warn(
              `[bot] could not notify admin ${adminId} — have they pressed Start on the bot?`,
              err instanceof GrammyError ? err.description : err,
            ),
          ),
      ),
    );
  }

  /** Shows the command menu to admins only. */
  async function registerCommands() {
    const commands = [
      { command: "menu", description: "Dashboard" },
      { command: "new", description: "New applications" },
      { command: "list", description: "List by status" },
      { command: "view", description: "Open an application by id" },
      { command: "search", description: "Search by name, email or phone" },
      { command: "stats", description: "Stats" },
      { command: "help", description: "Help" },
    ];
    await bot.api.setMyCommands([], { scope: { type: "default" } }).catch(() => {});
    for (const id of admins) {
      await bot.api.setMyCommands(commands, { scope: { type: "chat", chat_id: id } }).catch(() => {});
    }
  }

  return { bot, notifyNewApplication, registerCommands };
}
