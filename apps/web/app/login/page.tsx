import { Logo } from "@/components/Logo";
import { LoginForm } from "@/components/LoginForm";

export const metadata = { title: "Sign in · BrandBrain" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const { error, next } = await searchParams;
  return (
    <main id="main" className="min-h-screen p-3">
      <div className="frame mx-auto flex min-h-[calc(100vh-24px)] max-w-[560px] flex-col gap-7 px-8 py-10">
        <Logo />
        <div className="flex flex-col gap-2">
          <span className="lbl">Sign in</span>
          <h1 className="text-[28px] font-medium leading-tight tracking-[-0.01em]">A link, not a password.</h1>
          <p className="text-[15px] leading-relaxed text-[var(--muted)]">Enter your e-mail and open the link we send. It is valid for 15 minutes.</p>
        </div>
        {error === "expired" && <p role="alert" className="rounded-xl bg-[#FBEFD6] px-4 py-3 text-[13px] text-[#7A4A00]">That link has expired or was already used. Request a new one.</p>}
        <LoginForm next={next} />
      </div>
    </main>
  );
}
