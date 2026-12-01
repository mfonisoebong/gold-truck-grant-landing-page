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

/** Where a submission is up to, for showing progress. */
export type SubmitProgress =
  | { phase: "preparing" } // shrinking photos in the browser
  | { phase: "uploading"; percent: number }
  | { phase: "processing" }; // everything sent; waiting for the server to reply

export type OnProgress = (progress: SubmitProgress) => void;

const UPLOAD_TIMEOUT_MS = 3 * 60_000; // generous, for slow mobile connections

/**
 * Posts the form with XMLHttpRequest rather than fetch, because only XHR
 * reports upload progress in browsers today.
 */
function post<T>(path: string, body: FormData, onProgress?: OnProgress): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_URL}/api${path}`);
    xhr.timeout = UPLOAD_TIMEOUT_MS;

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.({ phase: "uploading", percent: Math.min(100, Math.round((e.loaded / e.total) * 100)) });
    };
    xhr.upload.onload = () => onProgress?.({ phase: "processing" });

    xhr.onerror = () => reject(new SubmitError("We couldn't reach our servers. Check your connection and try again."));
    xhr.ontimeout = () => reject(new SubmitError("The upload took too long. Check your connection and try again."));

    xhr.onload = () => {
      let data: { error?: string; errors?: FieldErrors } = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        // Not JSON, e.g. an error page from a proxy; fall through to the generic message.
      }
      if (xhr.status >= 200 && xhr.status < 300) return resolve(data as T);
      // A proxy in front of the API may reject an oversized upload before the API sees it.
      const fallback =
        xhr.status === 413
          ? "Your files are too large. Please upload a smaller CV or image."
          : "Something went wrong. Please try again.";
      reject(new SubmitError(data.error ?? fallback, data.errors ?? {}));
    };

    onProgress?.({ phase: "uploading", percent: 0 });
    xhr.send(body);
  });
}

export async function submitApplication(
  input: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  amount: string;
    deviceType: string;
    workingCapital: string;
    selfie: File;
    cv: File | null;
  },
  onProgress?: OnProgress,
) {
  onProgress?.({ phase: "preparing" });
  const fd = new FormData();
  fd.append("firstName", input.firstName.trim());
  fd.append("lastName", input.lastName.trim());
  fd.append("email", input.email.trim());
  fd.append("phone", input.phone);
  fd.append("amount", input.amount);
  fd.append("deviceType", input.deviceType);
  if (input.workingCapital) fd.append("workingCapital", input.workingCapital);
  fd.append("selfie", await compressImage(input.selfie));
  if (input.cv) fd.append("cv", input.cv);
  return post<ApplicationSession>("/applications", fd, onProgress);
}

export async function submitKyc(
  session: ApplicationSession,
  input: { idType: string; nin: string; dateOfBirth: string; ssnLast4: string; ninDocument: File; consent: boolean },
  onProgress?: OnProgress,
) {
  onProgress?.({ phase: "preparing" });
  const fd = new FormData();
  fd.append("token", session.kycToken);
  fd.append("idType", input.idType);
  fd.append("nin", input.nin); // the ID's number, whatever its type
  fd.append("dateOfBirth", input.dateOfBirth);
  if (input.ssnLast4) fd.append("ssnLast4", input.ssnLast4);
  fd.append("consent", String(input.consent));
  fd.append("ninDocument", await compressImage(input.ninDocument));
  return post<{ ok: true }>(`/applications/${encodeURIComponent(session.id)}/kyc`, fd, onProgress);
}
