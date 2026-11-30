export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span className="relative flex size-9 items-center justify-center rounded-xl bg-gold text-ink">
        <TruckIcon className="size-5" />
      </span>
      <span className="leading-none">
        <span className="block text-[15px] font-semibold tracking-tight">Gold Truck</span>
        <span className="block font-mono text-[10px] tracking-[0.25em] uppercase opacity-60">Foundation</span>
      </span>
    </span>
  );
}

export function TruckIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M2 6h11v9H2zM13 9h4.5L21 12.5V15h-8z" strokeLinejoin="round" />
      <circle cx="6" cy="17.5" r="2" fill="currentColor" stroke="none" />
      <circle cx="17" cy="17.5" r="2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function Sparkle({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M12 0c.6 6.4 5.6 11.4 12 12-6.4.6-11.4 5.6-12 12-.6-6.4-5.6-11.4-12-12C6.4 11.4 11.4 6.4 12 0z" />
    </svg>
  );
}

export function Eyebrow({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={`inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.22em] uppercase ${className}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {children}
    </p>
  );
}
