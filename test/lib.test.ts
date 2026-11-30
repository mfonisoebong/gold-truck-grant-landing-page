import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decrypt, encrypt, hashToken, mask, newToken, tokenMatches } from "../src/server/lib/crypto.ts";
import { safeFilename, sniffMime } from "../src/server/lib/files.ts";
import { parseApplication, parseKyc, toE164 } from "../src/server/lib/validation.ts";
import { amountError, parseUsd, trackFor, validateApplication } from "../src/lib/validation.ts";
import { applicationForm, DOCX, EXE, file, JPEG, kycForm, PDF, PNG, WEBP } from "./fixtures.ts";

describe("crypto", () => {
  const key = randomBytes(32);

  it("round-trips and uses a fresh IV each time", () => {
    const a = encrypt("12345678901", key);
    const b = encrypt("12345678901", key);
    expect(a).not.toBe(b);
    expect(decrypt(a, key)).toBe("12345678901");
  });

  it("rejects tampered ciphertext and wrong keys", () => {
    const enc = encrypt("12345678901", key);
    const parts = enc.split(":");
    parts[3] = Buffer.from("00000000000").toString("base64");
    expect(() => decrypt(parts.join(":"), key)).toThrow();
    expect(() => decrypt(enc, randomBytes(32))).toThrow();
  });

  it("matches tokens only against their own hash", () => {
    const t = newToken();
    expect(tokenMatches(t, hashToken(t))).toBe(true);
    expect(tokenMatches(newToken(), hashToken(t))).toBe(false);
    expect(tokenMatches(t, null)).toBe(false);
  });

  it("masks all but the last four characters", () => {
    expect(mask("12345678901")).toBe("•••••••8901");
  });
});

describe("files", () => {
  it("sniffs real types from content", () => {
    expect(sniffMime(JPEG)).toBe("image/jpeg");
    expect(sniffMime(PNG)).toBe("image/png");
    expect(sniffMime(WEBP)).toBe("image/webp");
    expect(sniffMime(PDF)).toBe("application/pdf");
    expect(sniffMime(DOCX)).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    expect(sniffMime(EXE)).toBeNull();
  });

  it("builds safe filenames with the sniffed extension", () => {
    expect(safeFilename("../../etc/pass<wd>.exe", "image/png", "selfie")).toBe("etcpasswd.png");
    expect(safeFilename("", "application/pdf", "cv")).toBe("cv.pdf");
  });
});

describe("validation", () => {
  it("accepts a valid application and normalises it", async () => {
    const res = await parseApplication(applicationForm());
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.email).toBe("adaeze@startup.com");
    expect(res.data.phone).toBe("+2348031234567");
    expect(res.data.amountUsd).toBe(50_000);
    expect(res.data.selfie.mime).toBe("image/jpeg");
    expect(res.data.cv?.mime).toBe("application/pdf");
  });

  it("makes the CV optional", async () => {
    const res = await parseApplication(applicationForm({ cv: null }));
    expect(res.ok && res.data.cv).toBeNull();
  });

  it("reports every invalid field", async () => {
    const res = await parseApplication(
      applicationForm({ firstName: "", lastName: "1234", email: "nope", phone: "12345", selfie: null }),
    );
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(Object.keys(res.errors).sort()).toEqual(["email", "firstName", "lastName", "phone", "selfie"]);
  });

  it("rejects a file whose content doesn't match its claimed type", async () => {
    const res = await parseApplication(applicationForm({ selfie: file(EXE, "me.jpg", "image/jpeg") }));
    expect(!res.ok && res.errors.selfie).toMatch(/JPG, PNG or WebP/);
  });

  it("enforces the upload limits that keep a request under 4.5 MB", async () => {
    const bigImage = Buffer.concat([JPEG, Buffer.alloc(1.5 * 1024 * 1024)]);
    const bigCv = Buffer.concat([PDF, Buffer.alloc(2.5 * 1024 * 1024)]);
    const res = await parseApplication(
      applicationForm({ selfie: file(bigImage, "me.jpg", "image/jpeg"), cv: file(bigCv, "cv.pdf", "application/pdf") }),
    );
    expect(!res.ok && res.errors.selfie).toMatch(/1\.5 MB/);
    expect(!res.ok && res.errors.cv).toMatch(/2\.5 MB/);
  });

  it("accepts whole-dollar amounts within the grant range", () => {
    expect(parseUsd("$50,000")).toBe(50_000);
    expect(parseUsd(" 2000 ")).toBe(2_000);
    for (const bad of ["50,000.50", "-5000", "abc", "1e5", ""]) expect(parseUsd(bad)).toBeNull();

    expect(amountError("$2,000")).toBeUndefined();
    expect(amountError("$400,000")).toBeUndefined();
    expect(amountError("")).toMatch(/Enter the amount/);
    expect(amountError("1,999")).toContain("$2,000 to $400,000");
    expect(amountError("400001")).toContain("$2,000 to $400,000");
    expect(amountError("12.5")).toMatch(/whole dollar/);
  });

  it("maps amounts to the landing page's tracks", () => {
    expect([2_000, 50_000, 50_001, 150_000, 150_001, 400_000].map(trackFor)).toEqual([
      "Spark", "Spark", "Ignition", "Ignition", "Haul", "Haul",
    ]);
  });

  it("requires an amount on both the form and the server", async () => {
    const res = await parseApplication(applicationForm({ amount: "1000" }));
    expect(!res.ok && res.errors.amount).toContain("$2,000 to $400,000");
    const missing = await parseApplication(applicationForm({ amount: null }));
    expect(!missing.ok && missing.errors.amount).toMatch(/Enter the amount/);
    const client = validateApplication({ firstName: "Ada", lastName: "O", email: "a@b.co", phone: "08031234567", amount: "", selfie: null, cv: null });
    expect(client.amount).toMatch(/Enter the amount/);
  });

  it("normalises all Nigerian phone formats", () => {
    expect(toE164("08031234567")).toBe("+2348031234567");
    expect(toE164("2348031234567")).toBe("+2348031234567");
    expect(toE164("+2348031234567")).toBe("+2348031234567");
  });

  it("validates KYC, including consent", async () => {
    expect((await parseKyc(kycForm("t"))).ok).toBe(true);
    const res = await parseKyc(kycForm("t", { nin: "123", bvn: "abcdefghijk", consent: "false", ninDocument: null }));
    expect(!res.ok && Object.keys(res.errors).sort()).toEqual(["bvn", "consent", "nin", "ninDocument"]);
  });
});
