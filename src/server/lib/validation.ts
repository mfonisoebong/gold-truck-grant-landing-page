import {
  amountError,
  CV_TYPES,
  ELEVEN_DIGITS_RE,
  EMAIL_RE,
  formatMb,
  IMAGE_TYPES,
  NAME_RE,
  normalizePhone,
  parseUsd,
  PHONE_RE,
} from "../../lib/validation.ts";
import { MAX_CV_BYTES, MAX_UPLOAD_IMAGE_BYTES, sniffMime } from "./files.ts";

// The browser runs the same rules (src/lib/validation.ts) for UX; these are the ones that count.

export type FieldErrors = Record<string, string>;

export type UploadedFile = { name: string; mime: string; data: Buffer };

export type ApplicationData = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  /** Whole US dollars. */
  amountUsd: number;
  selfie: UploadedFile;
  cv: UploadedFile | null;
};

export type KycData = {
  nin: string;
  bvn: string;
  ninDocument: UploadedFile;
};

export type Result<T> = { ok: true; data: T } | { ok: false; errors: FieldErrors };

type Form = { get(name: string): FormDataEntryValue | null };

const str = (v: unknown) => (typeof v === "string" ? v : "");

/** Converts a valid Nigerian mobile number to +234XXXXXXXXXX. */
export function toE164(phone: string) {
  if (phone.startsWith("+234")) return phone;
  if (phone.startsWith("234")) return `+${phone}`;
  return `+234${phone.slice(1)}`;
}

async function checkFile(
  value: unknown,
  allowed: readonly string[],
  maxBytes: number,
  label: string,
  required: boolean,
  errors: FieldErrors,
  key: string,
): Promise<UploadedFile | null> {
  if (!(value instanceof File) || value.size === 0) {
    if (required) errors[key] = `${label} is required.`;
    return null;
  }
  if (value.size > maxBytes) {
    errors[key] = `${label} must be ${formatMb(maxBytes)} or smaller.`;
    return null;
  }
  const data = Buffer.from(await value.arrayBuffer());
  const mime = sniffMime(data);
  if (!mime || !allowed.includes(mime)) {
    errors[key] = `${label} must be ${allowed === IMAGE_TYPES ? "a JPG, PNG or WebP image" : "a PDF or Word document"}.`;
    return null;
  }
  return { name: value.name, mime, data };
}

export async function parseApplication(form: Form): Promise<Result<ApplicationData>> {
  const errors: FieldErrors = {};
  const firstName = str(form.get("firstName")).trim();
  const lastName = str(form.get("lastName")).trim();
  const email = str(form.get("email")).trim().toLowerCase();
  const phone = normalizePhone(str(form.get("phone")));

  if (!firstName) errors.firstName = "First name is required.";
  else if (!NAME_RE.test(firstName)) errors.firstName = "Enter a valid first name.";

  if (!lastName) errors.lastName = "Last name is required.";
  else if (!NAME_RE.test(lastName)) errors.lastName = "Enter a valid last name.";

  if (!email) errors.email = "Email is required.";
  else if (email.length > 254 || !EMAIL_RE.test(email)) errors.email = "Enter a valid email address.";

  if (!phone) errors.phone = "Phone number is required.";
  else if (!PHONE_RE.test(phone)) errors.phone = "Enter a valid Nigerian mobile number.";

  const amount = str(form.get("amount"));
  const amountMessage = amountError(amount);
  if (amountMessage) errors.amount = amountMessage;

  const selfie = await checkFile(form.get("selfie"), IMAGE_TYPES, MAX_UPLOAD_IMAGE_BYTES, "Selfie", true, errors, "selfie");
  const cv = await checkFile(form.get("cv"), CV_TYPES, MAX_CV_BYTES, "CV / Resume", false, errors, "cv");

  if (Object.keys(errors).length || !selfie) return { ok: false, errors };
  return { ok: true, data: { firstName, lastName, email, phone: toE164(phone), amountUsd: parseUsd(amount)!, selfie, cv } };
}

export async function parseKyc(form: Form): Promise<Result<KycData>> {
  const errors: FieldErrors = {};
  const nin = str(form.get("nin")).trim();
  const bvn = str(form.get("bvn")).trim();

  if (!nin) errors.nin = "NIN is required.";
  else if (!ELEVEN_DIGITS_RE.test(nin)) errors.nin = "NIN must be exactly 11 digits.";

  if (!bvn) errors.bvn = "BVN is required.";
  else if (!ELEVEN_DIGITS_RE.test(bvn)) errors.bvn = "BVN must be exactly 11 digits.";

  if (str(form.get("consent")) !== "true") errors.consent = "Please confirm you consent to identity verification.";

  const ninDocument = await checkFile(
    form.get("ninDocument"),
    IMAGE_TYPES,
    MAX_UPLOAD_IMAGE_BYTES,
    "NIN document image",
    true,
    errors,
    "ninDocument",
  );

  if (Object.keys(errors).length || !ninDocument) return { ok: false, errors };
  return { ok: true, data: { nin, bvn, ninDocument } };
}
