import { compressImage } from "./compress-image";
import type { FieldErrors } from "./validation";

// Talks to this app's own API routes (src/app/api/applications).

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
    res = await fetch(`/api${path}`, { method: "POST", body });
  } catch {
    throw new SubmitError("We couldn't reach our servers. Check your connection and try again.");
  }

  const data = (await res.json().catch(() => ({}))) as { error?: string; errors?: FieldErrors };
  if (!res.ok) {
    // The hosting platform may reject an oversized upload before our code sees it.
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
  input: { nin: string; bvn: string; ninDocument: File; consent: boolean },
) {
  const fd = new FormData();
  fd.append("token", session.kycToken);
  fd.append("nin", input.nin);
  fd.append("bvn", input.bvn);
  fd.append("consent", String(input.consent));
  fd.append("ninDocument", await compressImage(input.ninDocument));
  return post<{ ok: true }>(`/applications/${encodeURIComponent(session.id)}/kyc`, fd);
}
