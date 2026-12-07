import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost";
const styles: Record<Variant, string> = {
  primary: "bg-[var(--accent)] text-white hover:bg-[#4a3bd0] disabled:bg-[#ECE9FF] disabled:text-[var(--accent)]",
  secondary: "bg-white border border-[#D9D9DB] text-[var(--ink)] hover:border-[var(--ink)] disabled:text-[#A5A4A0]",
  ghost: "bg-transparent text-[var(--muted)] hover:text-[var(--ink)]",
};

/** shadcn-style button: pill, 36 px, one accent per view. */
export function Button({ variant = "secondary", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex h-9 items-center justify-center gap-2 rounded-full px-4 text-[13px] font-semibold transition-colors duration-[var(--motion-fast)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed ${styles[variant]} ${className}`}
    />
  );
}
