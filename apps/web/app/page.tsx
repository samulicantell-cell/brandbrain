export default function Home() {
  return (
    <main style={{ padding: 40, maxWidth: 720, margin: "0 auto" }}>
      <span className="lbl">BrandBrain</span>
      <h1 style={{ fontSize: 32, fontWeight: 500, letterSpacing: "-0.01em", marginTop: 12 }}>Skeleton is up.</h1>
      <p style={{ color: "var(--muted)", lineHeight: 1.5 }}>
        Health: <a href="/healthz">/healthz</a>
      </p>
    </main>
  );
}
