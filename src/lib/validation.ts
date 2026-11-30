// Shared by the form (browser) and the intake API (src/server), so the rules only live here.

/** Largest image an applicant may pick. Images are shrunk in the browser before upload. */
export const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
/** Largest CV. Kept low so a whole submission fits Vercel's 4.5 MB request limit. */
export const MAX_CV_BYTES = 2.5 * 1024 * 1024; // 2.5 MB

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
  bvn: string;
  ninDocument: File | null;
};

export const NAME_RE = /^[\p{L}][\p{L}' .-]{0,59}$/u;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Nigerian mobile numbers: 0803…, +234803…, 234803…
export const PHONE_RE = /^(?:\+?234|0)[789][01]\d{8}$/;
export const ELEVEN_DIGITS_RE = /^\d{11}$/;

export function normalizePhone(value: string) {
  return value.replace(/[\s()-]/g, "");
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
  else if (!PHONE_RE.test(phone)) errors.phone = "Enter a valid Nigerian mobile number.";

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
  const nin = input.nin.trim();
  const bvn = input.bvn.trim();

  if (!nin) errors.nin = "NIN is required.";
  else if (!ELEVEN_DIGITS_RE.test(nin)) errors.nin = "NIN must be exactly 11 digits.";

  if (!bvn) errors.bvn = "BVN is required.";
  else if (!ELEVEN_DIGITS_RE.test(bvn)) errors.bvn = "BVN must be exactly 11 digits.";

  const docError = checkFile(input.ninDocument, IMAGE_TYPES, "NIN document image", true);
  if (docError) errors.ninDocument = docError;

  return errors;
}

export function hasErrors(errors: FieldErrors) {
  return Object.values(errors).some(Boolean);
}
