import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";

const base = "w-full rounded-xl border-[1.5px] border-[#E6E6E8] bg-white px-3 py-2 text-[15px] leading-snug text-[var(--ink)] placeholder:text-[#A5A4A0] focus:border-[var(--accent)] focus:outline-none";

export function Input({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${base} h-10 ${className}`} />;
}
export function Textarea({ className = "", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${base} min-h-[88px] resize-y ${className}`} />;
}
export function Label({ htmlFor, children, hint }: { htmlFor: string; children: React.ReactNode; hint?: string }) {
  return (
    <label htmlFor={htmlFor} className="flex items-baseline justify-between text-[13px] font-semibold text-[var(--ink)]">
      <span>{children}</span>
      {hint && <span className="font-medium text-[12px] text-[var(--muted)]">{hint}</span>}
    </label>
  );
}
