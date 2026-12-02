import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 text-[13px] font-semibold">
      <svg width="22" height="22" viewBox="0 0 28 28" aria-hidden="true">
        <rect width="28" height="28" rx="8" fill="#5646DF" />
        <path d="M8 17.5c2.2-1.6 4.2-.2 6.4-1.4 2.4-1.3 3.4-4.2 6-4.9" fill="none" stroke="#FAFAF7" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="18.5" cy="10.5" r="3.2" fill="none" stroke="#FAFAF7" strokeWidth="3" />
      </svg>
      BrandBrain
    </Link>
  );
}
