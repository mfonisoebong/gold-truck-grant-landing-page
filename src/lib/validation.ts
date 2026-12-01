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
/** ID document: a photo (uploaded or taken with the camera) or a scanned PDF. */
export const ID_DOCUMENT_TYPES = [...IMAGE_TYPES, "application/pdf"] as const;

export type FieldErrors = Partial<Record<string, string>>;

export type ApplicationInput = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  amount: string;
  /** One of DEVICE_TYPES' values, or "" if not chosen yet. */
  deviceType: string;
  /** Optional working capital: money currently running the business, in US dollars. */
  workingCapital: string;
  selfie: File | null;
  cv: File | null;
};

/** The applicant's phone platform: decides whether they can install the Gold Truck app to fast-track their application. */
export const DEVICE_TYPES = [
  { value: "android", label: "Android" },
  { value: "ios", label: "iOS (iPhone)" },
] as const;
export const isDeviceType = (v: string) => DEVICE_TYPES.some((d) => d.value === v);

/** Accepted forms of ID. The values are sent to the bot, which keeps the same list. */
export const ID_TYPES = [
  { value: "drivers_license", label: "Driver’s License" },
  { value: "state_id", label: "State Issued ID" },
  { value: "passport", label: "Passport" },
  { value: "other_government_id", label: "Other government issued ID" },
] as const;
export type IdType = (typeof ID_TYPES)[number]["value"];
export const isIdType = (v: string): v is IdType => ID_TYPES.some((t) => t.value === v);

export type KycInput = {
  /** One of ID_TYPES' values, or "" if not chosen yet. */
  idType: string;
  /** The ID's number (field name kept as "nin" for compatibility with the bot's API). */
  nin: string;
  /** "YYYY-MM-DD", as produced by <input type="date">. */
  dateOfBirth: string;
  /** Optional; last 4 digits of a US Social Security Number. */
  ssnLast4: string;
  ninDocument: File | null;
};

export const MIN_APPLICANT_AGE = 18;
const MAX_APPLICANT_AGE = 120;
export const SSN_LAST4_RE = /^\d{4}$/;

/** Whole years between a "YYYY-MM-DD" birth date and `today`, or null if it isn't a real date. */
export function ageOn(dateOfBirth: string, today: Date): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOfBirth);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  // Rejects impossible dates such as 2001-02-30, which Date would roll over to March.
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  let age = today.getUTCFullYear() - y;
  const birthdayPassed = today.getUTCMonth() > mo - 1 || (today.getUTCMonth() === mo - 1 && today.getUTCDate() >= d);
  if (!birthdayPassed) age--;
  return age;
}

export function dateOfBirthError(value: string, today = new Date()): string | undefined {
  if (!value) return "Date of birth is required.";
  const age = ageOn(value, today);
  if (age === null || age < 0 || age > MAX_APPLICANT_AGE) return "Enter a valid date of birth.";
  if (age < MIN_APPLICANT_AGE) return `You must be at least ${MIN_APPLICANT_AGE} to apply.`;
  return undefined;
}

/** Latest birth date that passes the age check, for the date picker's `max`. */
export function latestAllowedDateOfBirth(today = new Date()) {
  const d = new Date(Date.UTC(today.getUTCFullYear() - MIN_APPLICANT_AGE, today.getUTCMonth(), today.getUTCDate()));
  return d.toISOString().slice(0, 10);
}

export const NAME_RE = /^[\p{L}][\p{L}' .-]{0,59}$/u;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// International numbers in E.164 form: "+", country code, then the number (8–15 digits in all).
export const PHONE_RE = /^\+[1-9]\d{7,14}$/;
// ID number formats differ by country and document: letters and digits, 4–20 characters once spaces and dashes are removed.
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

/** Optional. Blank means "not stated"; $0 is a valid answer. */
export function workingCapitalError(value: string): string | undefined {
  if (!value.trim()) return undefined;
  if (parseUsd(value) === null) return "Enter a whole dollar amount, e.g. 10,000, or leave it blank.";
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
  if (allowed === ID_DOCUMENT_TYPES) return "a photo (JPG, PNG or WebP) or a PDF";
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

  if (!input.deviceType) errors.deviceType = "Choose the type of phone you use.";
  else if (!isDeviceType(input.deviceType)) errors.deviceType = "Choose Android or iOS.";

  const fundsMessage = workingCapitalError(input.workingCapital);
  if (fundsMessage) errors.workingCapital = fundsMessage;

  const selfieError = checkFile(input.selfie, IMAGE_TYPES, "Selfie", true);
  if (selfieError) errors.selfie = selfieError;

  const cvError = checkFile(input.cv, CV_TYPES, "CV / Resume", false, MAX_CV_BYTES);
  if (cvError) errors.cv = cvError;

  return errors;
}

export function validateKyc(input: KycInput): FieldErrors {
  const errors: FieldErrors = {};
  const nin = normalizeNationalId(input.nin);

  if (!input.idType) errors.idType = "Choose the type of ID you're providing.";
  else if (!isIdType(input.idType)) errors.idType = "Choose one of the listed ID types.";

  if (!nin) errors.nin = "ID number is required.";
  else if (!NATIONAL_ID_RE.test(nin)) errors.nin = "Enter the number exactly as shown on your ID: 4–20 letters and digits.";

  const dobMessage = dateOfBirthError(input.dateOfBirth);
  if (dobMessage) errors.dateOfBirth = dobMessage;

  if (input.ssnLast4 && !SSN_LAST4_RE.test(input.ssnLast4)) errors.ssnLast4 = "Enter exactly 4 digits, or leave it blank.";

  const docError = checkFile(input.ninDocument, ID_DOCUMENT_TYPES, "ID document", true);
  if (docError) errors.ninDocument = docError;

  return errors;
}

export function hasErrors(errors: FieldErrors) {
  return Object.values(errors).some(Boolean);
}
