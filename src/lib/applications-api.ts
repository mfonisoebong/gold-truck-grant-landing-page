import type { FieldErrors } from "./validation";

// Base URL of the gold-truck-grant-bot intake API. Inlined at build time.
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
    throw new SubmitError(data.error ?? "Something went wrong. Please try again.", data.errors ?? {});
  }
  return data as T;
}

export function submitApplication(input: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  selfie: File;
  cv: File | null;
}) {
  const fd = new FormData();
  fd.append("firstName", input.firstName.trim());
  fd.append("lastName", input.lastName.trim());
  fd.append("email", input.email.trim());
  fd.append("phone", input.phone);
  fd.append("selfie", input.selfie);
  if (input.cv) fd.append("cv", input.cv);
  return post<ApplicationSession>("/applications", fd);
}

export function submitKyc(session: ApplicationSession, input: { nin: string; bvn: string; ninDocument: File; consent: boolean }) {
  const fd = new FormData();
  fd.append("token", session.kycToken);
  fd.append("nin", input.nin);
  fd.append("bvn", input.bvn);
  fd.append("consent", String(input.consent));
  fd.append("ninDocument", input.ninDocument);
  return post<{ ok: true }>(`/applications/${encodeURIComponent(session.id)}/kyc`, fd);
}
