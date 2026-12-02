import Link from "next/link";
import { Logo } from "@/components/Logo";
import { UrlForm } from "@/components/landing/UrlForm";

const LEVELS = [
  { when: "Always on", name: "Core", items: ["Who you are and for whom", "The promise, in your words", "Your voice on one page", "The rules that never bend"] },
  { when: "When designing", name: "Craft", items: ["Colour roles and type", "Layout, motion, imagery", "How you sound in each channel", "Finnish, Swedish, English"] },
  { when: "When claiming", name: "Proof", items: ["Offers and prices", "Every claim with its source", "Templates and approved work", "What it learned from you"] },
];

export default function Home() {
  return (
    <main id="main" className="min-h-screen p-3">
      <div className="frame mx-auto flex max-w-[1280px] flex-col gap-16 px-6 pb-16 pt-6 md:px-12">
        <nav aria-label="Main" className="flex flex-wrap items-center justify-between gap-3">
          <Logo />
          <div className="flex gap-1 text-[14px] font-medium text-[#3A3936]">
            <Link href="/" className="rounded-full px-3.5 py-2.5 hover:bg-[#F1F1F2]">Home</Link>
            <Link href="/studio" className="rounded-full px-3.5 py-2.5 hover:bg-[#F1F1F2]">Studio</Link>
            <a href="#pricing" className="rounded-full px-3.5 py-2.5 hover:bg-[#F1F1F2]">Pricing</a>
          </div>
        </nav>
        <section className="flex flex-col items-center gap-8 text-center">
          <div className="flex max-w-[760px] flex-col gap-4">
            <h1 className="text-[40px] font-medium leading-[1.05] tracking-[-0.02em] md:text-[56px]">One brand brain. Every tool on-brand.</h1>
            <p className="text-[17px] leading-relaxed text-[var(--muted)] md:text-[19px]">Paste your URL, drop in your guidelines. In about 90 seconds you have a brand brain that Claude, ChatGPT and your own templates all follow.</p>
          </div>
          <UrlForm />
        </section>
        <section className="flex flex-col gap-8" aria-labelledby="levels">
          <div className="flex flex-col gap-2">
            <h2 id="levels" className="text-[28px] font-medium tracking-[-0.01em]">What's in a brain</h2>
            <p className="text-[15px] text-[var(--muted)]">Three levels. The core is always on; the rest opens when a tool needs it.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {LEVELS.map((l) => (
              <div key={l.name} className="flex flex-col gap-4 rounded-3xl border border-[#EEEEF0] bg-[#F8F8F9] p-7">
                <span className="lbl">{l.when}</span>
                <h3 className="text-[22px] font-medium">{l.name}</h3>
                <ul className="flex flex-col gap-2 text-[14px] leading-relaxed text-[#3A3936]">
                  {l.items.map((i) => (
                    <li key={i} className="flex gap-2.5"><span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 flex-none rounded-full bg-[var(--accent)]" />{i}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
        <section id="pricing" className="grid gap-4 md:grid-cols-2" aria-labelledby="pricing-title">
          <div className="flex flex-col gap-3 rounded-3xl border border-[#EEEEF0] p-7">
            <h2 id="pricing-title" className="text-[22px] font-medium">Free brain</h2>
            <p className="text-[14px] leading-relaxed text-[var(--muted)]">One brain per e-mail, three checked samples, Add to Claude, Add to ChatGPT, Skill download, share link.</p>
            <span className="text-[28px] font-medium">0 €</span>
          </div>
          <div className="flex flex-col gap-3 rounded-3xl border border-[#EEEEF0] p-7">
            <h2 className="text-[22px] font-medium">Studio</h2>
            <p className="text-[14px] leading-relaxed text-[var(--muted)]">Six locked templates, three variants in FI/SV/EN, checker report, PNG and PDF export, decision log. Ten generations included.</p>
            <span className="text-[28px] font-medium">[PRICE]</span>
          </div>
        </section>
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFEFF0] pt-6 text-[13px] text-[var(--muted)]">
          <span>BrandBrain · public data only · owners can request deletion from any brand book page</span>
          <Link href="/login">Sign in</Link>
        </footer>
      </div>
    </main>
  );
}
