"use client";
import { BorderBeam } from "border-beam";
import { ThinkingOrb } from "thinking-orbs";
import type { ReactNode } from "react";

/** The one signature effect per view: the beam marks the card an agent is working on right now. */
export function WorkingCard({ active, children, radius = 20 }: { active: boolean; children: ReactNode; radius?: number }) {
  if (!active) return <>{children}</>;
  return (
    <BorderBeam colorVariant="ocean" theme="light" staticColors borderRadius={radius} strength={0.9} duration={3.4}>
      {children}
    </BorderBeam>
  );
}

export function Orb({ state = "working" }: { state?: "working" | "composing" | "searching" | "weaving" | "solving" }) {
  return (
    <span className="inline-flex" aria-hidden="true">
      <ThinkingOrb state={state} size={20} theme="light" />
    </span>
  );
}
