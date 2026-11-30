import type { ApplicationsRepo } from "./db/applications.ts";
import type { StateRepo } from "./db/state.ts";
import { encrypt } from "./lib/crypto.ts";
import { MAX_REQUEST_BYTES } from "./lib/files.ts";
import { parseApplication, parseKyc } from "./lib/validation.ts";

export type IntakeDeps = {
  repo: ApplicationsRepo;
  state: StateRepo;
  encryptionKey: Buffer;
  /** Called once an application is complete (KYC attached). Should not block the response. */
  onSubmitted: (applicationId: number) => void;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RATE_LIMIT = { max: 20, windowSeconds: 15 * 60 };

const json = (body: unknown, status = 200, headers?: HeadersInit) => Response.json(body, { status, headers });

/**
 * Client IP for rate limiting. Vercel (and most proxies) set these headers and
 * overwrite any value the client sends.
 */
export function clientIp(request: Request) {
  return (
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

/** Shared checks for both steps: rate limit, size, and a parseable multipart body. */
async function readSubmission(request: Request, deps: IntakeDeps): Promise<FormData | Response> {
  const { allowed, retryAfterSeconds } = await deps.state.hit(`intake:${clientIp(request)}`, RATE_LIMIT.max, RATE_LIMIT.windowSeconds);
  if (!allowed) {
    return json({ error: "Too many submissions. Please try again later." }, 429, { "Retry-After": String(retryAfterSeconds) });
  }

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_REQUEST_BYTES) {
    return json({ error: "Your files are too large. Please upload a smaller CV or image." }, 413);
  }

  try {
    return await request.formData();
  } catch {
    return json({ error: "Expected a multipart form submission." }, 400);
  }
}

/** Step 1: personal details, selfie, optional CV. */
export async function handleCreateApplication(request: Request, deps: IntakeDeps): Promise<Response> {
  const form = await readSubmission(request, deps);
  if (form instanceof Response) return form;

  const parsed = await parseApplication(form);
  if (!parsed.ok) return json({ error: "Please fix the highlighted fields.", errors: parsed.errors }, 400);

  const created = await deps.repo.create(parsed.data);
  return json({ id: created.publicId, kycToken: created.kycToken }, 201);
}

/** Step 2: NIN, BVN, NIN document, consent. Requires the token from step 1. */
export async function handleSubmitKyc(request: Request, publicId: string, deps: IntakeDeps): Promise<Response> {
  const form = await readSubmission(request, deps);
  if (form instanceof Response) return form;

  const token = form.get("token");
  if (!UUID_RE.test(publicId) || typeof token !== "string" || !token) {
    return json({ error: "Application not found. Please start again." }, 404);
  }

  const parsed = await parseKyc(form);
  if (!parsed.ok) return json({ error: "Please fix the highlighted fields.", errors: parsed.errors }, 400);

  const result = await deps.repo.attachKyc(publicId, token, {
    ninEncrypted: encrypt(parsed.data.nin, deps.encryptionKey),
    bvnEncrypted: encrypt(parsed.data.bvn, deps.encryptionKey),
    ninDocument: parsed.data.ninDocument,
  });

  if (!result.ok) {
    return result.reason === "already_submitted"
      ? json({ error: "This application has already been submitted." }, 409)
      : json({ error: "Application not found. Please start again." }, 404);
  }

  deps.onSubmitted(result.id);
  return json({ ok: true });
}
