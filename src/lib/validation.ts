export const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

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
  selfie: File | null;
  cv: File | null;
};

export type KycInput = {
  nin: string;
  bvn: string;
  ninDocument: File | null;
};

const NAME_RE = /^[\p{L}][\p{L}' .-]{0,59}$/u;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Nigerian mobile numbers: 0803…, +234803…, 234803…
const PHONE_RE = /^(?:\+?234|0)[789][01]\d{8}$/;
const ELEVEN_DIGITS_RE = /^\d{11}$/;

export function normalizePhone(value: string) {
  return value.replace(/[\s()-]/g, "");
}

function checkFile(
  file: File | null,
  allowed: readonly string[],
  label: string,
  required: boolean,
): string | undefined {
  if (!file || file.size === 0) {
    return required ? `${label} is required.` : undefined;
  }
  if (!allowed.includes(file.type)) {
    return `${label} must be ${describeTypes(allowed)}.`;
  }
  if (file.size > MAX_FILE_BYTES) {
    return `${label} must be 5 MB or smaller.`;
  }
  return undefined;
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

  const selfieError = checkFile(input.selfie, IMAGE_TYPES, "Selfie", true);
  if (selfieError) errors.selfie = selfieError;

  const cvError = checkFile(input.cv, CV_TYPES, "CV / Resume", false);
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
