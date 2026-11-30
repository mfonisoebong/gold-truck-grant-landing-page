// Minimal valid file headers for each accepted type.
export const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00]);
export const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
export const WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.from([0x24, 0, 0, 0]), Buffer.from("WEBPVP8 ")]);
export const PDF = Buffer.from("%PDF-1.7\n%âãÏÓ\n");
export const DOCX = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(26), Buffer.from("word/document.xml")]);
export const EXE = Buffer.from("MZ\x90\x00\x03\x00\x00\x00");

export const file = (data: Buffer, name: string, type: string) => new File([new Uint8Array(data)], name, { type });

export function applicationForm(overrides: Record<string, string | File | null> = {}) {
  const values: Record<string, string | File | null> = {
    firstName: "Adaeze",
    lastName: "Okafor",
    email: "Adaeze@Startup.com",
    phone: "0803 123 4567",
    amount: "$50,000",
    selfie: file(JPEG, "me.jpg", "image/jpeg"),
    cv: file(PDF, "cv.pdf", "application/pdf"),
    ...overrides,
  };
  return toFormData(values);
}

export function kycForm(token: string, overrides: Record<string, string | File | null> = {}) {
  return toFormData({
    token,
    nin: "12345678901",
    bvn: "22345678901",
    consent: "true",
    ninDocument: file(PNG, "nin.png", "image/png"),
    ...overrides,
  });
}

function toFormData(values: Record<string, string | File | null>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) if (v !== null) fd.append(k, v);
  return fd;
}



