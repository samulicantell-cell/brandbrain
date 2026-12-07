import type { ButtonHTMLAttributes } from "react";

/** Toggle chip (aria-pressed). The selected chip carries the accent border. */
export function Chip({ selected, className = "", children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      {...props}
      className={`inline-flex items-center gap-1.5 rounded-full border-[1.5px] px-3 py-2 text-[13px] font-medium transition-colors duration-[var(--motion-fast)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${selected ? "border-[var(--accent)] bg-white text-[var(--ink)]" : "border-transparent bg-transparent text-[var(--muted)] hover:text-[var(--ink)]"} ${className}`}
    >
      {children}
    </button>
  );
}
