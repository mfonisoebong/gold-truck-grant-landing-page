"use client";

import { useEffect, useId, useMemo, useRef, useState, type InputHTMLAttributes, type ReactNode } from "react";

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
};

export function TextField({ label, hint, error, className, ...props }: TextFieldProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`h-12 rounded-xl border bg-white/70 px-4 text-[15px] text-ink outline-none transition placeholder:text-ink/35 focus:bg-white focus:ring-4 ${
          error
            ? "border-clay focus:ring-clay/15"
            : "border-ink/15 hover:border-ink/30 focus:border-ink focus:ring-gold/40"
        } ${className ?? ""}`}
        {...props}
      />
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

/**
 * Selfie field: upload a photo, or take one with the device camera.
 */
export function SelfieField({
  file,
  onChange,
  error,
}: {
  file: File | null;
  onChange: (file: File | null) => void;
  error?: string;
}) {
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  };

  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Your browser can't open the camera here. Upload a photo instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 720 } },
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
      setCameraError("Camera access was blocked. Allow it in your browser, or upload a photo.");
    }
  };

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const size = Math.min(video.videoWidth, video.videoHeight);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    // Mirror so the saved photo matches the preview the user saw.
    ctx.translate(size, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, (video.videoWidth - size) / 2, (video.videoHeight - size) / 2, size, size, 0, 0, size, size);
    canvas.toBlob(
      (blob) => {
        if (blob) onChange(new File([blob], `selfie-${Date.now()}.jpg`, { type: "image/jpeg" }));
        stopCamera();
      },
      "image/jpeg",
      0.9,
    );
  };

  if (cameraOn) {
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-ink">Selfie</span>
        <div className="relative overflow-hidden rounded-xl bg-ink">
          <video ref={videoRef} playsInline muted className="aspect-square w-full -scale-x-100 object-cover sm:aspect-video" />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="aspect-[3/4] h-3/4 rounded-[50%] border-2 border-dashed border-gold/80" />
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
              onClick={capture}
              aria-label="Take photo"
              className="size-14 rounded-full border-4 border-paper bg-gold transition hover:scale-105 active:scale-95"
            />
          </div>
        </div>
        <p className="text-xs text-ink/55">Centre your face in the oval, in good light.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <FileField
        label="Selfie"
        hint="A clear, front-facing photo · JPG, PNG or WebP · max 5 MB"
        accept="image/jpeg,image/png,image/webp"
        capture="user"
        file={file}
        onChange={onChange}
        error={error}
        icon={<FaceIcon />}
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
