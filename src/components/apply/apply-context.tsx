"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { ApplyModal } from "./apply-modal";

const ApplyContext = createContext<{ open: () => void } | null>(null);

export function ApplyProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  return (
    <ApplyContext.Provider value={{ open }}>
      {children}
      <ApplyModal open={isOpen} onClose={close} />
    </ApplyContext.Provider>
  );
}

export function useApply() {
  const ctx = useContext(ApplyContext);
  if (!ctx) throw new Error("useApply must be used inside <ApplyProvider>");
  return ctx;
}

export function ApplyButton({
  children = "Apply for a grant",
  variant = "gold",
  className = "",
}: {
  children?: ReactNode;
  variant?: "gold" | "ink" | "ghost";
  className?: string;
}) {
  const { open } = useApply();
  const styles = {
    gold: "bg-gold text-ink hover:bg-ink hover:text-gold",
    ink: "bg-ink text-paper hover:bg-gold hover:text-ink",
    ghost: "border border-current text-current hover:bg-ink hover:text-paper",
  }[variant];

  return (
    <button
      type="button"
      onClick={open}
      className={`group inline-flex items-center gap-3 rounded-full py-2 pr-2 pl-6 text-[15px] font-semibold transition-colors duration-300 ${styles} ${className}`}
    >
      {children}
      <span className="flex size-9 items-center justify-center rounded-full bg-ink text-gold transition-transform duration-300 group-hover:rotate-45 group-hover:bg-gold group-hover:text-ink">
        <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M4 12 12 4M5 4h7v7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </button>
  );
}
