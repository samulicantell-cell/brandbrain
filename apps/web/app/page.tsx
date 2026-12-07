import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/Logo";
import { UrlForm } from "@/components/landing/UrlForm";

const LEVELS = [
  {
    when: "Always on",
    name: "Core",
    tile: "linear-gradient(160deg, #8A7BFF, #5646DF)",
    accent: true,
    icon: (
      <>
        <circle cx="12" cy="12" r="3" />
        <circle cx="12" cy="12" r="8" />
      </>
    ),
    items: [
      "Who you are and for whom",
      "The promise, in your words",
      "Your voice on one page",
      "The rules that never bend",
    ],
  },
  {
    when: "When designing",
    name: "Craft",
    tile: "linear-gradient(160deg, #FFD9C2, #C94F6A)",
    accent: false,
    icon: <path d="M4 20c4-1 6-3 8-7l6-9 2 2-9 6c-4 2-6 4-7 8z" />,
    items: [
      "Colour roles and type",
      "Layout, motion, imagery",
      "How you sound in each channel",
      "Finnish, Swedish, English",
    ],
  },
  {
    when: "When claiming",
    name: "Proof",
    tile: "linear-gradient(160deg, #CFEFE3, #1F6F62)",
    accent: false,
    icon: (
      <>
        <path d="M12 3 4 7v5c0 5 3.5 8 8 9 4.5-1 8-4 8-9V7z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    items: [
      "Offers and prices",
      "Every claim with its source",
      "Templates and approved work",
      "What it learned from you",
    ],
  },
];

const SOURCES = [
  {
    name: "Website URL",
    hint: "Public pages become colours, type, voice and claims",
    icon: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
      </>
    ),
  },
  {
    name: "Guidelines PDF",
    hint: "Added on the next screen, becomes rules and tokens",
    icon: (
      <>
        <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
        <path d="M14 3v6h6M8 13h8M8 17h8" />
      </>
    ),
  },
  {
    name: "Deck",
    hint: "PPTX you approved, read for layout and examples",
    icon: (
      <>
        <rect x="3" y="4" width="18" height="13" rx="2" />
        <path d="M12 17v4M8 21h8" />
      </>
    ),
  },
];

const WHO = [
  {
    name: "For marketing teams",
    text: "Everyone writes and designs from the same brain. Less rework, fewer off-brand surprises.",
    pic: (
      <div className="flex w-[260px] flex-col gap-3 rounded-2xl bg-white px-[18px] py-4 shadow-[0_18px_40px_rgba(20,20,19,.10)]">
        <div className="flex justify-between text-[12px] font-semibold">
          <span>Checker</span>
          <span className="text-[var(--muted)]">This week</span>
        </div>
        <div className="flex h-[90px] items-end gap-2">
          {[
            ["55%", "#C9C2FF"],
            ["72%", "#8A7BFF"],
            ["64%", "#C9C2FF"],
            ["96%", "#5646DF"],
            ["80%", "#8A7BFF"],
          ].map(([h, bg]) => (
            <span key={`${h}${bg}`} className="flex-1 rounded-[6px]" style={{ height: h, background: bg }} />
          ))}
        </div>
        <span className="text-[12px] text-[var(--muted)]">Pieces passed first time</span>
      </div>
    ),
  },
  {
    name: "For founders and small teams",
    text: "No designer on staff? Studio makes the piece, the checker signs it off, you publish.",
    pic: (
      <div className="relative h-[150px] w-[280px]">
        <div className="absolute left-5 top-[46px] w-[240px] rounded-[14px] bg-white px-3.5 py-3 text-[13px] text-[var(--muted)] shadow-[0_6px_16px_rgba(20,20,19,.05)]">
          Deck · approved
        </div>
        <div className="absolute left-2.5 top-6 w-[260px] rounded-[14px] bg-white px-3.5 py-3 text-[13px] text-[var(--muted)] shadow-[0_8px_20px_rgba(20,20,19,.07)]">
          Newsletter · approved
        </div>
        <div className="absolute left-0 top-0 flex w-[280px] items-center gap-2.5 rounded-[14px] bg-white px-4 py-3.5 shadow-[0_16px_36px_rgba(20,20,19,.12)]">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#ECE9FF] text-[var(--accent)]">
            <Icon size={16} stroke={2.4}>
              <path d="m5 12 5 5 9-10" />
            </Icon>
          </span>
          <span className="text-[14px] font-semibold">Social post · on-brand, ready</span>
        </div>
      </div>
    ),
  },
  {
    name: "For agencies and partners",
    text: "Share the brain instead of a 60-page PDF. Partners get the rules, the voice and the sources.",
    pic: (
      <span
        className="inline-flex h-[84px] w-[84px] items-center justify-center rounded-3xl text-white shadow-[0_18px_40px_rgba(86,70,223,.35)]"
        style={{ background: "linear-gradient(160deg, #8A7BFF, #5646DF)" }}
      >
        <Icon size={36}>
          <path d="M12 3 4 7v5c0 5 3.5 8 8 9 4.5-1 8-4 8-9V7z" />
          <path d="m9 12 2 2 4-4" />
        </Icon>
      </span>
    ),
  },
];

const TOOLS: { name: string; style: React.CSSProperties; main?: boolean }[] = [
  { name: "Skill download", style: { left: "2%", top: 110, transform: "rotate(-16deg)" } },
  { name: "ChatGPT", style: { left: "21%", top: 50, transform: "rotate(-8deg)" } },
  { name: "Claude", style: { left: "50%", top: 14, transform: "translateX(-50%)" }, main: true },
  { name: "Figma / Canva", style: { right: "21%", top: 50, transform: "rotate(8deg)" } },
  { name: "Any MCP client", style: { right: "2%", top: 110, transform: "rotate(16deg)" } },
];

const FAQ = [
  {
    q: "What is a brand brain?",
    a: "A small folder your brand fits in: your rules, colour and type tokens, voice examples in your own sentences, your offers and every claim with its source. Open formats, so Claude, ChatGPT and our templates all read the same thing. Fix something once and the brain remembers.",
  },
  {
    q: "Can I start from my brand guidelines instead of a URL?",
    a: "Yes. Paste the URL first, then add a guidelines PDF, logo files and fonts on the next screen. Rules and tokens from the guidelines win over what the site suggests, and the brand book shows which source each one came from.",
  },
  {
    q: "Can I use it in ChatGPT or Claude?",
    a: "Every brain has a read-only MCP endpoint you add to Claude or ChatGPT as a custom connector, with no sign-in. You can also download the brain as a Skill folder and use it anywhere that reads plain files.",
  },
  {
    q: "What happens to my site's data?",
    a: "We read public pages only and store what the brain needs: tokens, rules, voice examples and claims with their source URL. Owners can request deletion from any brand book page.",
  },
];

function Icon({ children, size = 16, stroke = 2 }: { children: ReactNode; size?: number; stroke?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function Swatch({ bg, size = 28, border }: { bg: string; size?: number; border?: boolean }) {
  return (
    <span
      className={`inline-block rounded-lg ${border ? "border border-[#D9D4C8]" : ""}`}
      style={{ width: size, height: size, background: bg }}
    />
  );
}

export default function Home() {
  return (
    <main id="main" className="flex min-h-screen flex-col gap-3 p-3">
      {/* ===== hero ===== */}
      <section
        className="ld-hero relative flex flex-col overflow-hidden rounded-[32px] px-4 pt-6 md:px-6"
        aria-labelledby="hero-title"
      >
        <nav aria-label="Main" className="flex justify-center">
          <div className="ld-pill inline-flex flex-wrap items-center justify-center gap-1 py-2 pl-3.5 pr-2">
            <span className="mr-2.5 [&>a]:text-[17px] [&>a]:font-bold [&>a]:tracking-[-0.03em] [&_svg]:h-7 [&_svg]:w-7">
              <Logo />
            </span>
            <Link href="/" className="ld-lnk" aria-current="page">
              Home
            </Link>
            <Link href="/studio" className="ld-lnk">
              Studio
            </Link>
            <a href="#pricing" className="ld-lnk">
              Pricing
            </a>
            <Link
              href="/login"
              className="ld-dark ml-1.5 rounded-full px-5 py-[11px] text-[14px] font-semibold"
            >
              Sign in
            </Link>
          </div>
        </nav>

        <div className="mx-auto mt-16 flex max-w-[980px] flex-col items-center gap-[22px] text-center md:mt-[104px]">
          <h1
            id="hero-title"
            className="text-[clamp(40px,6vw,76px)] font-bold leading-[1.02] tracking-[-0.035em] [text-wrap:balance]"
          >
            One brand brain. Every tool on-brand.
          </h1>
          <p className="max-w-[640px] text-[18px] leading-[1.5] text-[#3A3936] [text-wrap:pretty]">
            Paste your URL, drop in your guidelines. In about 90 seconds you have a brand brain that Claude,
            ChatGPT and your own templates all follow.
          </p>
        </div>

        <div className="ld-form mx-auto mt-10 flex w-full max-w-[960px] flex-col gap-3">
          <UrlForm />
          <ul
            className="grid list-none gap-2.5 p-0 [grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr))]"
            aria-label="Sources a brain can read"
          >
            {SOURCES.map((s) => (
              <li key={s.name}>
                <a href="#url" className="ld-drop">
                  <span className="ic">
                    <Icon>{s.icon}</Icon>
                  </span>
                  <span>
                    <strong className="font-semibold">{s.name}</strong>
                    <br />
                    <span className="text-[var(--muted)]">{s.hint}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* fan of sample cards: decorative */}
        <div className="ld-fan" aria-hidden="true">
          <div className="card c1">
            <span className="tag">Brand book</span>
            <span className="ld-serif text-[30px] leading-[1.05] tracking-[-0.02em]">
              Colour roles,
              <br />
              type, voice.
            </span>
          </div>
          <div className="card c2">
            <div className="flex gap-1">
              <span className="h-[3px] flex-1 rounded-[2px] bg-white" />
              <span className="h-[3px] flex-1 rounded-[2px] bg-white/35" />
              <span className="h-[3px] flex-1 rounded-[2px] bg-white/35" />
            </div>
            <div className="flex flex-col gap-2">
              <span className="tag">Reel 9:16</span>
              <span className="text-[13px] text-white/85">Caption, hook and cut rules from the brain.</span>
            </div>
          </div>
          <div className="card c3">
            <div className="flex items-center justify-between">
              <span className="h-[34px] w-[34px] rounded-[10px] bg-[var(--ink)]" />
              <span className="tag" style={{ background: "rgba(20,20,19,.08)" }}>
                Social post
              </span>
            </div>
            <div className="flex flex-col gap-3.5">
              <span className="ld-serif text-[38px] leading-[1.02] tracking-[-0.02em]">
                Your brand,
                <br />
                your words.
              </span>
              <div className="flex gap-1.5">
                <Swatch bg="#141413" />
                <Swatch bg="#5646DF" />
                <Swatch bg="#F49A7A" />
                <Swatch bg="#fff" border />
              </div>
            </div>
          </div>
          <div className="card c4">
            <span className="tag">Components</span>
            <div className="flex flex-col gap-2.5">
              <span className="flex h-11 items-center justify-center rounded-xl bg-[var(--ink)] text-[14px] font-semibold">
                Primary action
              </span>
              <span className="flex h-11 items-center justify-center rounded-xl border-[1.5px] border-white text-[14px] font-semibold">
                Secondary
              </span>
              <span className="flex h-[42px] items-center rounded-[10px] bg-white/85 px-3 text-[13px] text-[var(--muted)]">
                you@brand.fi
              </span>
            </div>
          </div>
          <div className="card c5">
            <span className="tag">Deck</span>
            <div className="flex flex-col gap-2">
              <span className="h-[70px] rounded-[10px] bg-white/90" />
              <span className="h-[70px] rounded-[10px] bg-white/60" />
            </div>
          </div>
        </div>
      </section>

      {/* ===== body ===== */}
      <div className="overflow-hidden rounded-[32px] bg-white">
        {/* what's in a brain */}
        <section
          className="mx-auto flex max-w-[1180px] flex-col items-center gap-10 px-6 pb-10 pt-[100px]"
          aria-labelledby="levels"
        >
          <div className="flex flex-col items-center gap-3.5 text-center">
            <h2 id="levels" className="ld-h2">
              What's in a brain
            </h2>
            <p className="ld-lead max-w-[520px]">
              Three levels. The core is always on; the rest opens when a tool needs it.
            </p>
          </div>
          <ul className="grid w-full list-none gap-4 p-0 [grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr))]">
            {LEVELS.map((l) => (
              <li
                key={l.name}
                className="flex flex-col gap-5 rounded-[28px] border border-[#EEEEF0] bg-[#F8F8F9] p-[30px]"
              >
                <div className="flex items-center justify-between">
                  <span
                    className="inline-flex h-11 w-11 items-center justify-center rounded-[14px] text-white"
                    style={{ background: l.tile }}
                  >
                    <Icon size={20}>{l.icon}</Icon>
                  </span>
                  <span className={`ld-eyebrow ${l.accent ? "text-[var(--accent)]" : "text-[var(--muted)]"}`}>
                    {l.when}
                  </span>
                </div>
                <h3 className="text-[24px] font-semibold tracking-[-0.02em]">{l.name}</h3>
                <ul className="flex list-none flex-col gap-2.5 p-0">
                  {l.items.map((i) => (
                    <li key={i} className="ld-li">
                      {i}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>

        {/* reads, writes, checks */}
        <section
          className="mx-auto flex max-w-[1180px] flex-col items-center gap-14 px-6 py-20"
          aria-labelledby="how"
        >
          <div className="flex flex-col items-center gap-4 text-center">
            <h2 id="how" className="ld-h2 max-w-[820px]">
              Reads your brand. Writes it down. Checks every piece.
            </h2>
            <p className="ld-lead max-w-[560px]">
              Your site and guidelines become rules a tool can follow. Every piece gets a score before you see
              it, and every correction you make is remembered.
            </p>
          </div>

          <div className="ld-stage">
            <div
              className="left-1/2 top-10 flex h-[480px] w-[440px] max-w-full -translate-x-1/2 flex-col justify-end gap-2.5 overflow-hidden rounded-[28px] p-7"
              style={{ background: "linear-gradient(160deg, #DCE9FA 0%, #C9C2FF 50%, #F7E7DA 100%)" }}
              aria-hidden="true"
            >
              <span className="ld-eyebrow text-[#3A3936]">Brand book · halla.fi</span>
              <span className="ld-serif text-[40px] leading-[1.02] tracking-[-0.02em] text-[var(--ink)]">
                Warm after cold.
              </span>
              <div className="flex gap-1.5">
                <Swatch bg="#1F3D2E" size={30} />
                <Swatch bg="#D9552B" size={30} />
                <Swatch bg="#F3EFE6" size={30} />
                <Swatch bg="#141413" size={30} />
              </div>
            </div>

            <div className="ld-glass left-0 top-[70px] flex w-[230px] flex-col gap-1.5 p-[22px]">
              <span className="ld-eyebrow text-[var(--muted)]">On-brand score</span>
              <span className="text-[52px] font-bold leading-none tracking-[-0.04em]">96 %</span>
              <span className="text-[14px] text-[#3A3936]">Checked against 14 rules before export</span>
            </div>

            <ul className="left-10 top-[330px] flex list-none flex-col items-start gap-2.5 p-0">
              <li className="ld-bubble">
                <span className="ok bg-[var(--accent)]">
                  <Icon size={13} stroke={3}>
                    <path d="m5 12 5 5 9-10" />
                  </Icon>
                </span>
                Does this sound like us?
              </li>
              <li className="ld-bubble ml-7">
                <span className="ok bg-[#C94F6A]">
                  <Icon size={13} stroke={3}>
                    <path d="m5 12 5 5 9-10" />
                  </Icon>
                </span>
                Is the logo clear?
              </li>
            </ul>

            <div className="ld-glass right-0 top-[120px] flex w-[260px] flex-col gap-3 p-5">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-[11px] bg-[#ECE9FF] text-[var(--accent)]">
                  <Icon size={18}>
                    <path d="M12 3a4 4 0 0 0-4 4v1a4 4 0 0 0-3 7l1 1v3a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-3l1-1a4 4 0 0 0-3-7V7a4 4 0 0 0-4-4z" />
                  </Icon>
                </span>
                <span className="text-[15px] font-semibold">Fix once, remembered</span>
              </div>
              <p className="text-[14px] leading-[1.45] text-[#3A3936]">
                “Never use the pink outside the women's teams.” Added as a rule, applied everywhere.
              </p>
            </div>

            <div className="ld-glass right-[30px] top-[360px] flex w-[280px] items-center gap-3.5 px-5 py-[18px]">
              <span
                className="h-14 w-14 flex-none rounded-[14px]"
                style={{ background: "linear-gradient(160deg, #FFD9C2, #C94F6A)" }}
              />
              <div className="flex flex-col gap-1">
                <span className="text-[15px] font-semibold">Guidelines.pdf</span>
                <span className="text-[13px] text-[var(--muted)]">
                  14 rules, 6 colours, 2 fonts read. Site confirmed 11.
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* built for everyone */}
        <section
          className="mx-auto flex max-w-[1180px] flex-col gap-10 px-6 pb-[100px] pt-[60px]"
          aria-labelledby="who"
        >
          <div className="flex flex-col items-center gap-3.5 text-center">
            <h2 id="who" className="ld-h2">
              Built for everyone who touches the brand
            </h2>
            <p className="ld-lead max-w-[520px]">The same brain, read by people and by tools.</p>
          </div>
          <ul className="grid list-none gap-5 p-0 [grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr))]">
            {WHO.map((w) => (
              <li key={w.name} className="ld-who">
                <div className="pic" aria-hidden="true">
                  {w.pic}
                </div>
                <div className="flex flex-col gap-2">
                  <h3 className="text-[22px] font-semibold tracking-[-0.02em]">{w.name}</h3>
                  <p className="text-[15px] leading-[1.5] text-[var(--muted)]">{w.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* works where you work */}
        <section className="bg-[#F6F6F7] px-6 pb-20 pt-[100px]" aria-labelledby="works">
          <div className="mx-auto flex max-w-[1180px] flex-col items-center gap-6 text-center">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[var(--accent)] shadow-[0_10px_30px_rgba(20,20,19,.08)]">
              <Icon size={24}>
                <path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" />
                <path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" />
              </Icon>
            </span>
            <h2 id="works" className="ld-h2 max-w-[760px]">
              Works where you already work
            </h2>
            <p className="ld-lead max-w-[520px]">
              Add the brain to Claude or ChatGPT in one click, or download it as a Skill. Open formats, no
              lock-in.
            </p>
            <div className="ld-tiles">
              <ul className="contents list-none p-0">
                {TOOLS.map((t) => (
                  <li key={t.name} className={`ld-tile ${t.main ? "main" : ""}`} style={t.style}>
                    {t.name}
                  </li>
                ))}
              </ul>
              <p className="ld-tiles-note absolute left-1/2 top-[200px] flex -translate-x-1/2 flex-col items-center gap-1">
                <span className="text-[20px] font-semibold">Claude</span>
                <span className="text-[14px] text-[var(--muted)]">
                  Custom connector, read-only, no sign-in
                </span>
              </p>
            </div>
          </div>
        </section>

        {/* pricing */}
        <section id="pricing" className="px-6 pb-[100px] pt-[110px]" aria-labelledby="pricing-title">
          <div className="mx-auto flex max-w-[900px] flex-col items-center gap-10">
            <div className="flex flex-col items-center gap-3.5 text-center">
              <h2 id="pricing-title" className="ld-h2">
                Simple pricing
              </h2>
              <p className="text-[16px] text-[var(--muted)]">
                The brain is free. Studio is where you make things with it.
              </p>
            </div>
            <ul className="grid w-full list-none gap-4 p-0 [grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr))]">
              <li className="flex flex-col gap-5 rounded-3xl border border-[#EEEEF0] bg-[#F8F8F9] p-8">
                <h3 className="text-[15px] font-semibold">Free brain</h3>
                <div className="flex items-baseline gap-2">
                  <span className="ld-serif text-[52px] leading-none tracking-[-0.02em]">0 €</span>
                  <span className="text-[15px] text-[var(--muted)]">one brain per email</span>
                </div>
                <ul className="flex list-none flex-col gap-2.5 p-0">
                  <li className="ld-li">Brand book page in your own colours and fonts</li>
                  <li className="ld-li">Three sample assets, checked</li>
                  <li className="ld-li">Read-only MCP for Claude and ChatGPT, Skill download</li>
                </ul>
                <a href="#url" className="ld-cta mt-auto">
                  Make a free brain
                </a>
              </li>
              <li className="flex flex-col gap-5 rounded-3xl border-[1.5px] border-[var(--accent)] bg-white p-8">
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] font-semibold">Studio</h3>
                  <span className="ld-eyebrow text-[var(--accent)]">Recommended</span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="ld-serif text-[52px] leading-none tracking-[-0.02em]">[PRICE]</span>
                  <span className="text-[15px] text-[var(--muted)]">/month</span>
                </div>
                <ul className="flex list-none flex-col gap-2.5 p-0">
                  <li className="ld-li">Six locked templates: social, carousel, ads, cards, one-pager</li>
                  <li className="ld-li">Finnish, Swedish and English, three variants per brief</li>
                  <li className="ld-li">Checker report, PNG and PDF export</li>
                </ul>
                <Link href="/studio" className="ld-cta mt-auto">
                  Start in Studio
                </Link>
              </li>
            </ul>
          </div>
        </section>

        {/* faq */}
        <section className="mx-auto flex max-w-[980px] flex-col gap-9 px-6 pb-[100px]" aria-labelledby="faq">
          <h2 id="faq" className="ld-h2 text-center">
            Questions, answered.
          </h2>
          <div className="flex flex-col gap-3">
            {FAQ.map((f, i) => (
              <details key={f.q} className="ld-faq" open={i === 0}>
                <summary>
                  {f.q}
                  <Icon size={18}>
                    <path d="m6 9 6 6 6-6" />
                  </Icon>
                </summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* dark CTA + footer */}
        <footer className="ld-foot bg-[#0B0B0B] px-6 pb-10 pt-[120px] text-white">
          <div className="mx-auto flex max-w-[1180px] flex-col gap-[120px]">
            <div className="flex flex-col items-center gap-7 text-center">
              <h2 className="max-w-[860px] text-[clamp(36px,5vw,64px)] font-bold leading-[1.04] tracking-[-0.035em] [text-wrap:balance]">
                Your brand, <em className="font-normal text-[#9A9892]">understood</em> by every tool you use.
              </h2>
              <div className="flex flex-wrap justify-center gap-2.5">
                <a href="#url" className="ld-cta">
                  Make a free brain
                </a>
                <Link href="/studio" className="ld-cta-light">
                  See Studio
                </Link>
              </div>
            </div>
            <div className="grid gap-8 [grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))]">
              <div className="flex flex-col gap-3.5 md:col-span-2">
                <span className="brand [&>a]:text-[20px] [&>a]:font-bold [&>a]:tracking-[-0.03em] [&_svg]:h-7 [&_svg]:w-7">
                  <Logo />
                </span>
                <p className="max-w-[260px] text-[14px] leading-[1.5] text-[#B5B3AE]">
                  Turn a website into a brand brain that Claude, ChatGPT and templates all follow.
                </p>
              </div>
              <nav aria-label="Product" className="flex flex-col gap-2.5">
                <span className="text-[15px] font-semibold">Product</span>
                <a href="#url">Free brain</a>
                <Link href="/studio">Studio</Link>
                <a href="#pricing">Pricing</a>
                <a href="#faq">FAQ</a>
              </nav>
              <nav aria-label="Brain" className="flex flex-col gap-2.5">
                <span className="text-[15px] font-semibold">Brain</span>
                <a href="#works">Add to Claude</a>
                <a href="#works">Add to ChatGPT</a>
                <a href="#levels">Brain format</a>
                <a href="#how">Checker</a>
              </nav>
              <nav aria-label="Account" className="flex flex-col gap-2.5">
                <span className="text-[15px] font-semibold">Account</span>
                <Link href="/login">Sign in</Link>
                <Link href="/studio">Open Studio</Link>
              </nav>
            </div>
            <div className="flex flex-wrap justify-between gap-4 border-t border-[#2A2A2A] pt-6 text-[13px] text-[#B5B3AE]">
              <span>
                BrandBrain · public data only · owners can request deletion from any brand book page
              </span>
              <Link href="/login">Sign in</Link>
            </div>
          </div>
        </footer>
      </div>
    </main>
  );
}
