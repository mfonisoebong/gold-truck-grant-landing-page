"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";

export function FieldShell({
  id,
  label,
  hint,
  error,
  optional,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="flex items-baseline justify-between text-sm font-medium text-ink">
        <span>{label}</span>
        {optional && <span className="font-mono text-[11px] uppercase tracking-wider text-ink/45">Optional</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-clay">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-ink/55">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & {
  label: string;
  hint?: string;
  error?: string;
  /** Shows an "Optional" tag next to the label. */
  optional?: boolean;
};

export function TextField({ label, hint, error, optional, className, ...props }: TextFieldProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional}>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        // text-base (16px) on phones: iOS Safari zooms the whole page in when you tap an input
        // with smaller text, which pushes the form off-screen. min-w-0 + w-full keep it inside
        // its column; the date-picker classes stop iOS giving date inputs their own wider width.
        className={`h-12 w-full min-w-0 rounded-xl border bg-white/70 px-4 text-base text-ink outline-none transition placeholder:text-ink/35 focus:bg-white focus:ring-4 sm:text-[15px] [&::-webkit-date-and-time-value]:text-left [&[type=date]]:appearance-none ${
          error
            ? "border-clay focus:ring-clay/15"
            : "border-ink/15 hover:border-ink/30 focus:border-ink focus:ring-gold/40"
        } ${className ?? ""}`}
        {...props}
      />
    </FieldShell>
  );
}

type SelectFieldProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> & {
  label: string;
  hint?: string;
  error?: string;
  /** Shown as the first, unselectable option until the user picks one. */
  placeholder: string;
  options: readonly { value: string; label: string }[];
};

/** A native <select>, styled like TextField. Native so phones show their own picker. */
export function SelectField({ label, hint, error, placeholder, options, className, value, ...props }: SelectFieldProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <div className="relative">
        <select
          id={id}
          value={value}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          // text-base on phones: see TextField (stops iOS zooming in on tap).
          className={`h-12 w-full min-w-0 appearance-none rounded-xl border bg-white/70 pr-11 pl-4 text-base outline-none transition focus:bg-white focus:ring-4 sm:text-[15px] ${
            value ? "text-ink" : "text-ink/35"
          } ${
            error
              ? "border-clay focus:ring-clay/15"
              : "border-ink/15 hover:border-ink/30 focus:border-ink focus:ring-gold/40"
          } ${className ?? ""}`}
          {...props}
        >
          <option value="" disabled>
            {placeholder}
          </option>
          {options.map((o) => (
            <option key={o.value} value={o.value} className="text-ink">
              {o.label}
            </option>
          ))}
        </select>
        <svg
          viewBox="0 0 16 16"
          className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-ink/50"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </FieldShell>
  );
}

function useObjectUrl(file: File | null) {
  const url = useMemo(() => (file && file.type.startsWith("image/") ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);
  return url;
}

/**
 * Shows a file name on one line, shortening the middle so the extension stays
 * visible: "my-very-long-curriculum-vi….pdf". The full name is in the tooltip.
 */
function FileName({ name }: { name: string }) {
  const dot = name.lastIndexOf(".");
  const hasExt = dot > 0 && name.length - dot <= 6;
  const base = hasExt ? name.slice(0, dot) : name;
  const ext = hasExt ? name.slice(dot) : "";
  return (
    <p className="flex min-w-0 text-sm font-medium text-ink" title={name}>
      <span className="truncate">{base}</span>
      <span className="shrink-0">{ext}</span>
    </p>
  );
}

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FileField({
  label,
  hint,
  error,
  optional,
  accept,
  file,
  onChange,
  icon,
  capture,
}: {
  label: string;
  hint: string;
  error?: string;
  optional?: boolean;
  accept: string;
  file: File | null;
  onChange: (file: File | null) => void;
  icon: ReactNode;
  capture?: "user" | "environment";
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const preview = useObjectUrl(file);
  const [dragging, setDragging] = useState(false);

  return (
    <FieldShell id={id} label={label} error={error} optional={optional}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const dropped = e.dataTransfer.files?.[0];
          if (dropped) onChange(dropped);
        }}
        className={`group relative flex items-center gap-4 rounded-xl border border-dashed p-3 transition ${
          error
            ? "border-clay bg-clay/5"
            : dragging
              ? "border-ink bg-gold/20"
              : "border-ink/25 bg-white/50 hover:border-ink/50 hover:bg-white/80"
        }`}
      >
        <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-ink/5 text-ink/60">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- local blob preview
            <img src={preview} alt="" className="size-full object-cover" />
          ) : (
            icon
          )}
        </div>
        <div className="min-w-0 flex-1">
          {file ? (
            <>
              <FileName name={file.name} />
              <p className="text-xs text-ink/55">{formatBytes(file.size)}</p>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-ink">
                Drop a file or <span className="underline decoration-gold decoration-2 underline-offset-2">browse</span>
              </p>
              <p id={`${id}-hint`} className="text-xs text-ink/55">
                {hint}
              </p>
            </>
          )}
        </div>
        {file && (
          <button
            type="button"
            onClick={() => {
              onChange(null);
              if (inputRef.current) inputRef.current.value = "";
            }}
            className="relative z-10 shrink-0 rounded-full px-3 py-1.5 text-xs font-medium text-ink/70 hover:bg-ink/5 hover:text-ink"
          >
            Remove
          </button>
        )}
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={accept}
          capture={capture}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : `${id}-hint`}
          onChange={(e) => onChange(e.target.files?.[0] ?? null)}
          className={`absolute inset-0 cursor-pointer opacity-0 ${file ? "pointer-events-none" : ""}`}
        />
      </div>
    </FieldShell>
  );
}

type CameraMode = {
  /** Which camera to ask for: the front one for selfies, the rear one for documents. */
  facing: "user" | "environment";
  /** Guide drawn over the preview. */
  frame: "oval" | "card" | "passport";
  /** File name prefix for captured photos. */
  name: string;
  tip: string;
};

/**
 * A file field that can also take a photo with the device camera, in the browser.
 * Works on phones (front or rear camera) and laptops (webcam).
 */
export function CameraFileField({
  label,
  hint,
  accept,
  capture,
  file,
  onChange,
  error,
  icon,
  camera,
}: {
  label: string;
  hint: string;
  accept: string;
  /** Passed to the upload input. Leave unset to let phones offer files, photos and camera. */
  capture?: "user" | "environment";
  file: File | null;
  onChange: (file: File | null) => void;
  error?: string;
  icon: ReactNode;
  camera: CameraMode;
}) {
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mirror = camera.facing === "user"; // a front camera preview feels natural mirrored

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  };

  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Your browser can't open the camera here. Upload a file instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        // Documents need more resolution than a selfie for the text to stay legible.
        video:
          camera.facing === "user"
            ? { facingMode: "user", width: { ideal: 720 }, height: { ideal: 720 } }
            : { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOn(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      setCameraError("Camera access was blocked. Allow it in your browser, or upload a file.");
    }
  };

  const takePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const { videoWidth: vw, videoHeight: vh } = video;
    // Selfies are cropped square around the face; documents keep the whole frame.
    const [sw, sh] = camera.frame === "oval" ? [Math.min(vw, vh), Math.min(vw, vh)] : [vw, vh];
    const canvas = document.createElement("canvas");
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (mirror) {
      // Mirror so the saved photo matches the preview the user saw.
      ctx.translate(sw, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, sw, sh);
    canvas.toBlob(
      (blob) => {
        if (blob) onChange(new File([blob], `${camera.name}-${Date.now()}.jpg`, { type: "image/jpeg" }));
        stopCamera();
      },
      "image/jpeg",
      0.9,
    );
  };

  if (cameraOn) {
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-ink">{label}</span>
        <div className="relative overflow-hidden rounded-xl bg-ink">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`w-full object-cover ${mirror ? "-scale-x-100" : ""} ${
              camera.frame === "oval" ? "aspect-square sm:aspect-video" : "aspect-[4/3] sm:aspect-video"
            }`}
          />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            {camera.frame === "oval" ? (
              <div className="aspect-[3/4] h-3/4 rounded-[50%] border-2 border-dashed border-gold/80" />
            ) : camera.frame === "passport" ? (
              // ID-3 passport page (125 × 88 mm).
              <div className="aspect-[1.42] w-[85%] rounded-lg border-2 border-dashed border-gold/80" />
            ) : (
              // ID-1 card (85.6 × 54 mm): driver's licences and most ID cards.
              <div className="aspect-[1.586] w-[85%] rounded-xl border-2 border-dashed border-gold/80" />
            )}
          </div>
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-3 bg-gradient-to-t from-ink/80 to-transparent p-4">
            <button
              type="button"
              onClick={stopCamera}
              className="rounded-full px-4 py-2 text-sm font-medium text-paper/80 hover:text-paper"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={takePhoto}
              aria-label="Take photo"
              className="size-14 rounded-full border-4 border-paper bg-gold transition hover:scale-105 active:scale-95"
            />
          </div>
        </div>
        <p className="text-xs text-ink/55">{camera.tip}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <FileField
        label={label}
        hint={hint}
        accept={accept}
        capture={capture}
        file={file}
        onChange={onChange}
        error={error}
        icon={icon}
      />
      <div className="flex items-center gap-2 text-xs text-ink/60">
        <span>or</span>
        <button
          type="button"
          onClick={startCamera}
          className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 px-3 py-1.5 font-medium text-ink hover:border-ink hover:bg-white"
        >
          <CameraIcon /> {file ? "Retake with camera" : "Take one with your camera"}
        </button>
      </div>
      {cameraError && <p className="text-xs font-medium text-clay">{cameraError}</p>}
    </div>
  );
}

/** Selfie: upload a photo, or take one with the front camera. */
export function SelfieField({
  file,
  onChange,
  error,
}: {
  file: File | null;
  onChange: (file: File | null) => void;
  error?: string;
}) {
  return (
    <CameraFileField
      label="Selfie"
      hint="A clear, front-facing photo · JPG, PNG or WebP · max 5 MB"
      accept="image/jpeg,image/png,image/webp"
      capture="user"
      file={file}
      onChange={onChange}
      error={error}
      icon={<FaceIcon />}
      camera={{ facing: "user", frame: "oval", name: "selfie", tip: "Centre your face in the oval, in good light." }}
    />
  );
}

/**
 * Evidence of the applicant's ID: upload a photo or scanned PDF, or photograph it
 * with the rear camera. `idLabel` is the chosen ID type, e.g. "Passport".
 */
export function IdDocumentField({
  file,
  onChange,
  error,
  accept,
  idLabel,
  isPassport,
}: {
  file: File | null;
  onChange: (file: File | null) => void;
  error?: string;
  accept: string;
  idLabel?: string;
  isPassport?: boolean;
}) {
  const what = idLabel ?? "ID";
  return (
    <CameraFileField
      label={idLabel ? `${idLabel} document` : "ID document"}
      hint={`Photo or scan of your ${isPassport ? "passport photo page" : what} · JPG, PNG, WebP or PDF · max 5 MB`}
      accept={accept}
      file={file}
      onChange={onChange}
      error={error}
      icon={<IdCardIcon />}
      camera={{
        facing: "environment",
        frame: isPassport ? "passport" : "card",
        name: "id-document",
        tip: isPassport
          ? "Open your passport at the photo page and fit it inside the frame, with no glare."
          : "Fit your ID inside the frame on a flat surface, with no glare and all text readable.",
      }}
    />
  );
}

export function FaceIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <circle cx="12" cy="9" r="4" />
      <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" strokeLinecap="round" />
    </svg>
  );
}

export function DocIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" strokeLinejoin="round" />
      <path d="M14 3v5h5M9 13h6M9 17h4" strokeLinecap="round" />
    </svg>
  );
}

export function IdCardIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="9" cy="11" r="2" />
      <path d="M6 16c.6-1.4 1.7-2 3-2s2.4.6 3 2M15 10h3M15 13h3" strokeLinecap="round" />
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" strokeLinejoin="round" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}
