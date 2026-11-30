import { compressImage } from "./compress-image";
import type { FieldErrors } from "./validation";

// Base URL of the gold-truck-grant-bot intake API. Inlined at build time,
// so set it before `next build` (e.g. in Vercel's environment variables).
const API_URL = (process.env.NEXT_PUBLIC_APPLICATIONS_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

export type ApplicationSession = { id: string; kycToken: string };

export class SubmitError extends Error {
  readonly fieldErrors: FieldErrors;

  constructor(message: string, fieldErrors: FieldErrors = {}) {
    super(message);
    this.fieldErrors = fieldErrors;
  }
}

async function post<T>(path: string, body: FormData): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api${path}`, { method: "POST", body });
  } catch {
    throw new SubmitError("We couldn't reach our servers. Check your connection and try again.");
  }

  const data = (await res.json().catch(() => ({}))) as { error?: string; errors?: FieldErrors };
  if (!res.ok) {
    // A proxy in front of the API may reject an oversized upload before the API sees it.
    const fallback =
      res.status === 413
        ? "Your files are too large. Please upload a smaller CV or image."
        : "Something went wrong. Please try again.";
    throw new SubmitError(data.error ?? fallback, data.errors ?? {});
  }
  return data as T;
}

export async function submitApplication(input: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  amount: string;
  selfie: File;
  cv: File | null;
}) {
  const fd = new FormData();
  fd.append("firstName", input.firstName.trim());
  fd.append("lastName", input.lastName.trim());
  fd.append("email", input.email.trim());
  fd.append("phone", input.phone);
  fd.append("amount", input.amount);
  fd.append("selfie", await compressImage(input.selfie));
  if (input.cv) fd.append("cv", input.cv);
  return post<ApplicationSession>("/applications", fd);
}

export async function submitKyc(
  session: ApplicationSession,
  input: { nin: string; ninDocument: File; consent: boolean },
) {
  const fd = new FormData();
  fd.append("token", session.kycToken);
  fd.append("nin", input.nin);
  fd.append("consent", String(input.consent));
  fd.append("ninDocument", await compressImage(input.ninDocument));
  return post<{ ok: true }>(`/applications/${encodeURIComponent(session.id)}/kyc`, fd);
}
