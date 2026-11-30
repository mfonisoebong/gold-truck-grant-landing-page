// Browser-side checks for the application form. The bot's intake API
// (gold-truck-grant-bot/src/lib/validation.ts and amount.ts) re-checks everything,
// so keep the two in step.

/** Largest image an applicant may pick. Images are shrunk in the browser before upload. */
export const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
/** Largest CV, matching the bot's 5 MB per-file limit. */
export const MAX_CV_BYTES = 5 * 1024 * 1024; // 5 MB

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const CV_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

export type FieldErrors = Partial<Record<string, string>>;

export type ApplicationInput = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  amount: string;
  selfie: File | null;
  cv: File | null;
};

export type KycInput = {
  nin: string;
  ninDocument: File | null;
};

export const NAME_RE = /^[\p{L}][\p{L}' .-]{0,59}$/u;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// International numbers in E.164 form: "+", country code, then the number (8–15 digits in all).
export const PHONE_RE = /^\+[1-9]\d{7,14}$/;
// National ID formats differ by country: letters and digits, 4–20 characters once spaces and dashes are removed.
export const NATIONAL_ID_RE = /^[A-Z0-9]{4,20}$/;

/** "+44 (20) 7946-0958" -> "+442079460958"; a leading "00" international prefix becomes "+". */
export function normalizePhone(value: string) {
  return value.replace(/[\s().-]/g, "").replace(/^00/, "+");
}

/** "ab 1234-567" -> "AB1234567" */
export function normalizeNationalId(value: string) {
  return value.replace(/[\s-]/g, "").toUpperCase();
}

// ---------------------------------------------------------------- grant amount (US dollars)

export const MIN_GRANT_USD = 2_000;
export const MAX_GRANT_USD = 400_000;

/** Same ranges as the Tracks section of the landing page. */
export const GRANT_TRACKS = [
  { name: "Spark", maxUsd: 50_000 },
  { name: "Ignition", maxUsd: 150_000 },
  { name: "Haul", maxUsd: MAX_GRANT_USD },
] as const;

export function trackFor(amountUsd: number) {
  return GRANT_TRACKS.find((t) => amountUsd <= t.maxUsd)?.name ?? null;
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
/** 50000 -> "$50,000" */
export function formatUsd(amount: number) {
  return usd.format(amount);
}

/**
 * Reads a whole-dollar amount typed as "50000", "50,000" or "$50,000".
 * Returns null for anything else (cents, letters, negative numbers…).
 */
export function parseUsd(value: string): number | null {
  const cleaned = value.replace(/[\s,$]/g, "");
  if (!/^\d{1,9}$/.test(cleaned)) return null;
  return Number(cleaned);
}

export function amountError(value: string): string | undefined {
  if (!value.trim()) return "Enter the amount you're applying for.";
  const amount = parseUsd(value);
  if (amount === null) return "Enter a whole dollar amount, e.g. 50,000.";
  if (amount < MIN_GRANT_USD || amount > MAX_GRANT_USD) {
    return `Grants range from ${formatUsd(MIN_GRANT_USD)} to ${formatUsd(MAX_GRANT_USD)}.`;
  }
  return undefined;
}

function checkFile(
  file: File | null,
  allowed: readonly string[],
  label: string,
  required: boolean,
  maxBytes = MAX_FILE_BYTES,
): string | undefined {
  if (!file || file.size === 0) {
    return required ? `${label} is required.` : undefined;
  }
  if (!allowed.includes(file.type)) {
    return `${label} must be ${describeTypes(allowed)}.`;
  }
  if (file.size > maxBytes) {
    return `${label} must be ${formatMb(maxBytes)} or smaller.`;
  }
  return undefined;
}

export function formatMb(bytes: number) {
  return `${Number((bytes / 1024 / 1024).toFixed(1))} MB`;
}

function describeTypes(allowed: readonly string[]) {
  if (allowed === IMAGE_TYPES) return "a JPG, PNG or WebP image";
  return "a PDF or Word document";
}

export function validateApplication(input: ApplicationInput): FieldErrors {
  const errors: FieldErrors = {};
  const first = input.firstName.trim();
  const last = input.lastName.trim();

  if (!first) errors.firstName = "First name is required.";
  else if (!NAME_RE.test(first)) errors.firstName = "Enter a valid first name.";

  if (!last) errors.lastName = "Last name is required.";
  else if (!NAME_RE.test(last)) errors.lastName = "Enter a valid last name.";

  if (!input.email.trim()) errors.email = "Email is required.";
  else if (!EMAIL_RE.test(input.email.trim())) errors.email = "Enter a valid email address.";

  const phone = normalizePhone(input.phone);
  if (!phone) errors.phone = "Phone number is required.";
  else if (!PHONE_RE.test(phone)) errors.phone = "Enter your number with its country code, e.g. +44 20 7946 0958.";

  const amountMessage = amountError(input.amount);
  if (amountMessage) errors.amount = amountMessage;

  const selfieError = checkFile(input.selfie, IMAGE_TYPES, "Selfie", true);
  if (selfieError) errors.selfie = selfieError;

  const cvError = checkFile(input.cv, CV_TYPES, "CV / Resume", false, MAX_CV_BYTES);
  if (cvError) errors.cv = cvError;

  return errors;
}

export function validateKyc(input: KycInput): FieldErrors {
  const errors: FieldErrors = {};
  const nin = normalizeNationalId(input.nin);

  if (!nin) errors.nin = "National ID number is required.";
  else if (!NATIONAL_ID_RE.test(nin)) errors.nin = "Enter the number exactly as shown on your ID: 4–20 letters and digits.";

  const docError = checkFile(input.ninDocument, IMAGE_TYPES, "National ID document image", true);
  if (docError) errors.ninDocument = docError;

  return errors;
}

export function hasErrors(errors: FieldErrors) {
  return Object.values(errors).some(Boolean);
}
