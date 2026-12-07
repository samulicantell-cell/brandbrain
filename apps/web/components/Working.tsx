"use client";
import { BorderBeam } from "border-beam";
import { type ReactNode, useEffect, useState } from "react";
import { ThinkingOrb } from "thinking-orbs";

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

/**
 * The one signature effect per view: the beam marks the card an agent is working on right now.
 * Under prefers-reduced-motion it becomes a static accent outline.
 */
export function WorkingCard({ active, children, radius = 20 }: { active: boolean; children: ReactNode; radius?: number }) {
  const reduced = useReducedMotion();
  if (!active) return <>{children}</>;
  if (reduced) return <div style={{ borderRadius: radius, outline: "2px solid var(--accent)", outlineOffset: 1 }}>{children}</div>;
  return (
    <BorderBeam colorVariant="ocean" theme="light" staticColors borderRadius={radius} strength={0.9} duration={3.4}>
      {children}
    </BorderBeam>
  );
}

export function Orb({ state = "working" }: { state?: "working" | "composing" | "searching" | "weaving" | "solving" }) {
  const reduced = useReducedMotion();
  if (reduced) return <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--accent)]" />;
  return (
    <span className="inline-flex" aria-hidden="true">
      <ThinkingOrb state={state} size={20} theme="light" />
    </span>
  );
}
