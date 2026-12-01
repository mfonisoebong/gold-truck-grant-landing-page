"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  CV_TYPES,
  DEVICE_TYPES,
  formatUsd,
  hasErrors,
  ID_DOCUMENT_TYPES,
  ID_TYPES,
  latestAllowedDateOfBirth,
  MAX_GRANT_USD,
  MIN_GRANT_USD,
  normalizeNationalId,
  parseUsd,
  trackFor,
  validateApplication,
  validateKyc,
  type FieldErrors,
} from "@/lib/validation";
import {
  SubmitError,
  submitApplication,
  submitKyc,
  type ApplicationSession,
  type SubmitProgress,
} from "@/lib/applications-api";
import { DocIcon, FileField, IdDocumentField, SelectField, SelfieField, TextField } from "./fields";

type Step = "application" | "kyc" | "done";

/** Runs a submission, routing server-side field errors back onto the form. Returns null on failure. */
async function runSubmit<T>(
  submit: () => Promise<T>,
  setErrors: (errors: FieldErrors) => void,
  setFormError: (message: string | null) => void,
): Promise<T | null> {
  setFormError(null);
  try {
    return await submit();
  } catch (err) {
    const e = err instanceof SubmitError ? err : new SubmitError("Something went wrong. Please try again.");
    setErrors(e.fieldErrors);
    setFormError(e.message);
    return null;
  }
}

export function ApplyModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="apply-title"
      className="m-auto h-dvh max-h-dvh w-full max-w-none bg-transparent p-0 sm:h-auto sm:max-h-[92dvh] sm:w-[min(64rem,calc(100%-2rem))] sm:rounded-[28px]"
    >
      {open && <ApplyFlow onClose={onClose} />}
    </dialog>
  );
}

function ApplyFlow({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<Step>("application");
  const [session, setSession] = useState<ApplicationSession | null>(null);

  return (
    // grid-cols-1 = minmax(0, 1fr): without it the mobile column grows to fit its widest
    // content (e.g. a long file name) and pushes the form off-screen.
    <div className="grid h-full grid-cols-1 overflow-hidden bg-paper sm:max-h-[92dvh] sm:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] sm:rounded-[28px]">
      {/* Side rail */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-ink p-8 text-paper sm:flex">
        <div className="absolute -top-24 -right-24 size-64 rounded-full bg-gold/20 blur-3xl" aria-hidden />
        <div className="relative">
          <p className="font-mono text-[11px] tracking-[0.2em] text-gold uppercase">Cohort 07 · 2027</p>
          <h2 id="apply-title" className="mt-4 font-display text-4xl leading-[1.05]">
            Let&apos;s get your <em className="text-gold">startup</em> moving.
          </h2>
        </div>
        <ol className="relative flex flex-col gap-5">
          <StepItem index={1} title="Your application" desc="Who you are, plus a selfie" state={step === "application" ? "current" : "done"} />
          <StepItem index={2} title="Identity (KYC)" desc="Your ID, date of birth & a copy of the ID" state={step === "kyc" ? "current" : step === "done" ? "done" : "todo"} />
          <StepItem index={3} title="Review" desc="Decision within 21 days" state={step === "done" ? "current" : "todo"} />
        </ol>
        <p className="relative text-xs leading-relaxed text-paper/50">
          Your data is encrypted in transit and only used to assess your grant application.
        </p>
      </aside>

      {/* Main */}
      <div className="flex min-h-0 min-w-0 flex-col">
        <header className="flex items-center justify-between border-b border-ink/10 px-6 py-4 sm:px-10">
          <div className="sm:hidden">
            <p className="font-mono text-[11px] tracking-[0.2em] text-ink/60 uppercase">
              Step {step === "application" ? 1 : step === "kyc" ? 2 : 3} of 3
            </p>
          </div>
          <p className="hidden font-mono text-[11px] tracking-[0.2em] text-ink/60 uppercase sm:block">
            {step === "application" ? "Grant application" : step === "kyc" ? "Know your customer" : "All done"}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-10 items-center justify-center rounded-full text-ink/70 hover:bg-ink/5 hover:text-ink"
          >
            <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="m3 3 10 10M13 3 3 13" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        {/* No bottom padding: a sticky element sticks to the scroll area's edge *minus* its padding,
            so bottom padding would float the submit bar above the bottom with the form showing beneath it. */}
        {/* overflow-x-hidden: the submit bar bleeds into this area's side padding, which some
            browsers would otherwise let you drag sideways. */}
        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-6 pt-8 sm:px-10">
          {step === "application" && (
            <ApplicationStep
              onDone={(s) => {
                setSession(s);
                setStep("kyc");
              }}
            />
          )}
          {step === "kyc" && session && <KycStep session={session} onDone={() => setStep("done")} />}
          {step === "done" && <DoneStep onClose={onClose} />}
        </div>
      </div>
    </div>
  );
}

function StepItem({
  index,
  title,
  desc,
  state,
}: {
  index: number;
  title: string;
  desc: string;
  state: "todo" | "current" | "done";
}) {
  return (
    <li className="flex items-start gap-4" aria-current={state === "current" ? "step" : undefined}>
      <span
        className={`flex size-8 shrink-0 items-center justify-center rounded-full font-mono text-xs transition ${
          state === "current"
            ? "bg-gold text-ink"
            : state === "done"
              ? "bg-paper/15 text-gold"
              : "border border-paper/25 text-paper/50"
        }`}
      >
        {state === "done" ? "✓" : `0${index}`}
      </span>
      <span>
        <span className={`block text-sm font-semibold ${state === "todo" ? "text-paper/50" : "text-paper"}`}>{title}</span>
        <span className="block text-xs text-paper/50">{desc}</span>
      </span>
    </li>
  );
}

function ApplicationStep({ onDone }: { onDone: (session: ApplicationSession) => void }) {
  const [values, setValues] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    amount: "",
    deviceType: "",
    workingCapital: "",
  });
  const [selfie, setSelfie] = useState<File | null>(null);
  const [cv, setCv] = useState<File | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  // null when idle; otherwise how far the current submission has got.
  const [progress, setProgress] = useState<SubmitProgress | null>(null);

  const set = (key: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
  };

  // Keep only digits and show them as "$50,000" while typing. Leading zeros are dropped,
  // but a lone "0" stays: "$0" is a real answer for working capital.
  const setDollars = (key: "amount" | "workingCapital") => (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 9);
    setValues((v) => ({ ...v, [key]: digits ? formatUsd(Number(digits)) : "" }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
  };
  const amount = parseUsd(values.amount);
  const track = amount !== null && amount >= MIN_GRANT_USD && amount <= MAX_GRANT_USD ? trackFor(amount) : null;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateApplication({ ...values, selfie, cv });
    setErrors(found);
    if (hasErrors(found) || !selfie) return;

    const session = await runSubmit(() => submitApplication({ ...values, selfie, cv }, setProgress), setErrors, setFormError);
    setProgress(null);
    if (session) onDone(session);
  };

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <div>
        <h3 className="font-display text-3xl text-ink sm:text-4xl">Tell us about you</h3>
        <p className="mt-1 text-sm text-ink/60">Takes about 3 minutes. We&apos;ll ask for identity verification next.</p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <TextField label="First name" name="firstName" autoComplete="given-name" placeholder="Amara" value={values.firstName} onChange={set("firstName")} error={errors.firstName} />
        <TextField label="Last name" name="lastName" autoComplete="family-name" placeholder="Lindqvist" value={values.lastName} onChange={set("lastName")} error={errors.lastName} />
        <TextField label="Email" name="email" type="email" autoComplete="email" placeholder="you@startup.com" value={values.email} onChange={set("email")} error={errors.email} />
        <TextField label="Phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+44 20 7946 0958" hint="Include your country code" value={values.phone} onChange={set("phone")} error={errors.phone} />
        <TextField
          label="Grant amount requested (USD)"
          name="amount"
          inputMode="numeric"
          autoComplete="off"
          placeholder="$50,000"
          value={values.amount}
          onChange={setDollars("amount")}
          error={errors.amount}
          hint={
            track
              ? `${track} track`
              : `In US dollars, from ${formatUsd(MIN_GRANT_USD)} to ${formatUsd(MAX_GRANT_USD)}`
          }
          className="font-mono"
        />
        <TextField
          label="Working Capital (USD)"
          optional
          name="workingCapital"
          inputMode="numeric"
          autoComplete="off"
          placeholder="$10,000"
          value={values.workingCapital}
          onChange={setDollars("workingCapital")}
          error={errors.workingCapital}
          hint="How much money is currently running the business? Enter $0 if none."
          className="font-mono"
        />
        <SelectField
          label="Type of device"
          name="deviceType"
          placeholder="Choose your phone"
          options={DEVICE_TYPES}
          value={values.deviceType}
          onChange={set("deviceType")}
          error={errors.deviceType}
          hint="Tells us whether you can install the Gold Truck app to fast-track your application."
        />
      </div>

      <SelfieField
        file={selfie}
        onChange={(f) => {
          setSelfie(f);
          setErrors((er) => ({ ...er, selfie: undefined }));
        }}
        error={errors.selfie}
      />

      <FileField
        label="CV / Resume"
        optional
        hint="PDF or Word · max 5 MB"
        accept={CV_TYPES.join(",")}
        file={cv}
        onChange={(f) => {
          setCv(f);
          setErrors((er) => ({ ...er, cv: undefined }));
        }}
        error={errors.cv}
        icon={<DocIcon />}
      />

      <FormError message={formError} />
      <SubmitRow progress={progress} label="Continue to KYC" />
    </form>
  );
}

function KycStep({ session, onDone }: { session: ApplicationSession; onDone: () => void }) {
  const [idType, setIdType] = useState("");
  const [nin, setNin] = useState("");
  // Labels follow the chosen ID type, e.g. "Passport number".
  const idLabel = ID_TYPES.find((t) => t.value === idType)?.label;
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [ssnLast4, setSsnLast4] = useState("");
  const [doc, setDoc] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  // null when idle; otherwise how far the current submission has got.
  const [progress, setProgress] = useState<SubmitProgress | null>(null);

  // Letters, digits, spaces and dashes only; formats vary by country.
  const onNinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNin(e.target.value.replace(/[^A-Za-z0-9 -]/g, "").toUpperCase().slice(0, 30));
    if (errors.nin) setErrors((er) => ({ ...er, nin: undefined }));
  };

  const onSsnChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSsnLast4(e.target.value.replace(/\D/g, "").slice(0, 4));
    if (errors.ssnLast4) setErrors((er) => ({ ...er, ssnLast4: undefined }));
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateKyc({ idType, nin, dateOfBirth, ssnLast4, ninDocument: doc });
    if (!consent) found.consent = "Please confirm you consent to identity verification.";
    setErrors(found);
    if (hasErrors(found) || !doc) return;

    const result = await runSubmit(
      () => submitKyc(session, { idType, nin: normalizeNationalId(nin), dateOfBirth, ssnLast4, ninDocument: doc, consent }, setProgress),
      setErrors,
      setFormError,
    );
    setProgress(null);
    if (result) onDone();
  };

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <div>
        <h3 className="font-display text-3xl text-ink sm:text-4xl">Verify your identity</h3>
        <p className="mt-1 text-sm text-ink/60">
          Grants are paid to verified founders only. Your identity details are never shared outside our verification partners.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <SelectField
          label="ID type"
          name="idType"
          placeholder="Choose your ID"
          options={ID_TYPES}
          value={idType}
          onChange={(e) => {
            setIdType(e.target.value);
            if (errors.idType) setErrors((er) => ({ ...er, idType: undefined }));
          }}
          error={errors.idType}
        />
        <TextField
          label={idLabel ? `${idLabel} number` : "ID number"}
          name="nin"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="e.g. AB1234567"
          value={nin}
          onChange={onNinChange}
          error={errors.nin}
          hint="Exactly as shown on your ID"
          className="font-mono tracking-widest"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <TextField
          label="Date of birth"
          name="dateOfBirth"
          type="date"
          autoComplete="bday"
          max={latestAllowedDateOfBirth()}
          value={dateOfBirth}
          onChange={(e) => {
            setDateOfBirth(e.target.value);
            if (errors.dateOfBirth) setErrors((er) => ({ ...er, dateOfBirth: undefined }));
          }}
          error={errors.dateOfBirth}
          hint="You must be 18 or older"
        />
        <TextField
          label="Last 4 digits of SSN"
          optional
          name="ssnLast4"
          inputMode="numeric"
          autoComplete="off"
          placeholder="1234"
          value={ssnLast4}
          onChange={onSsnChange}
          error={errors.ssnLast4}
          hint="US applicants only"
          className="font-mono tracking-widest"
        />
      </div>

      <IdDocumentField
        idLabel={idLabel}
        isPassport={idType === "passport"}
        accept={ID_DOCUMENT_TYPES.join(",")}
        file={doc}
        onChange={(f) => {
          setDoc(f);
          setErrors((er) => ({ ...er, ninDocument: undefined }));
        }}
        error={errors.ninDocument}
      />

      <div className="flex flex-col gap-1.5">
        <label className="flex cursor-pointer items-start gap-3 text-sm text-ink/75">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => {
              setConsent(e.target.checked);
              setErrors((er) => ({ ...er, consent: undefined }));
            }}
            className="mt-0.5 size-4 shrink-0 accent-ink"
          />
          I consent to Gold Truck Foundation verifying my identity details with the relevant authorities for the purpose of this grant
          application.
        </label>
        {errors.consent && <p role="alert" className="text-xs font-medium text-clay">{errors.consent}</p>}
      </div>

      <FormError message={formError} />
      <SubmitRow progress={progress} label="Submit application" />
    </form>
  );
}

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-2xl border border-clay/30 bg-clay/10 px-4 py-3 text-sm font-medium text-clay">
      {message}
    </p>
  );
}

function progressLabel(progress: SubmitProgress) {
  switch (progress.phase) {
    case "preparing":
      return "Preparing your files…";
    case "uploading":
      return progress.percent < 100 ? `Uploading… ${progress.percent}%` : "Uploading… 100%";
    case "processing":
      return "Finishing up…";
  }
}

function SubmitRow({ progress, label }: { progress: SubmitProgress | null; label: string }) {
  const busy = progress !== null;
  // Preparing and finishing have no measurable progress, so the bar animates instead of filling.
  const percent = progress?.phase === "uploading" ? progress.percent : progress?.phase === "processing" ? 100 : null;

  return (
    <div className="sticky bottom-0 -mx-6 mt-2 border-t border-ink/10 bg-paper/95 backdrop-blur sm:-mx-10">
      {busy && (
        <div
          role="progressbar"
          aria-label="Upload progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent ?? undefined}
          className="absolute inset-x-0 -top-px h-1 overflow-hidden bg-ink/10"
        >
          {percent === null ? (
            <div className="h-full w-1/3 animate-progress-indeterminate bg-gold" />
          ) : (
            <div className="h-full bg-gold transition-[width] duration-300 ease-out" style={{ width: `${percent}%` }} />
          )}
        </div>
      )}
      <div className="flex items-center justify-between gap-4 px-6 py-4 sm:px-10">
        <p className="min-w-0 truncate text-sm text-ink/65" aria-live="polite">
          {busy ? progressLabel(progress) : ""}
        </p>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-ink px-7 text-[15px] font-semibold text-paper transition hover:bg-gold hover:text-ink disabled:cursor-wait disabled:opacity-70"
        >
          {busy ? (
            <>
              <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
              {progress.phase === "uploading" ? `${progress.percent}%` : "Please wait"}
            </>
          ) : (
            <>
              {label}
              <span aria-hidden>→</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

function DoneStep({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex flex-col items-start gap-6 py-6">
      <div className="flex size-16 items-center justify-center rounded-full bg-gold text-ink">
        <svg viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
          <path d="m5 12 5 5 9-10" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <div>
        <h3 className="font-display text-4xl text-ink sm:text-5xl">
          You&apos;re on the <em>road</em>.
        </h3>
        <p className="mt-3 max-w-md text-ink/65">
          Your application and identity details are in. Our review panel responds within 21 days — keep an eye on your inbox.
        </p>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="inline-flex h-12 items-center rounded-full bg-ink px-7 text-[15px] font-semibold text-paper hover:bg-gold hover:text-ink"
      >
        Back to site
      </button>
    </div>
  );
}
