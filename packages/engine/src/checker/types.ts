import type { Brain, Language } from "../brain/types.ts";
import type { LayoutReport } from "../renderer/measure.ts";
import type { SlotValues, Template } from "../templates/index.ts";

export type Severity = "block" | "warn" | "autofix";

export interface Finding {
  /** rule id, e.g. locale.quotes */
  id: string;
  severity: Severity;
  /** slot id, "page", or "text" */
  location: string;
  message: string;
  /** For autofix: the corrected text for the located slot. */
  fix?: string;
  /** For autofix: the transform itself, so fixes compose when several apply to one slot (in-process only). */
  apply?: (text: string) => string;
}

export interface CheckContext {
  brain: Brain;
  lang: Language;
  /** Text per slot (strings only; list items flattened as slot[i] or slot[i].key). */
  texts: Record<string, string>;
  slots?: SlotValues;
  template?: Template;
  formatId?: string;
  layout?: LayoutReport;
  /** brand family → pinned family the renderer substituted (allowed by the brand-fonts rule, reported as a warn). */
  fontSubstitutes?: Record<string, string>;
  /** Flags the brief or template may set (ad, discount, b2b_email, ai_image). */
  flags?: { paid?: boolean; discount?: boolean; b2bEmail?: boolean; aiImage?: boolean };
}

export type Rule = (ctx: CheckContext) => Finding[];

export interface CheckReport {
  findings: Finding[];
  blocks: number;
  warns: number;
  autofixes: number;
  /** Texts after every autofix is applied (what the Writer should use). */
  fixedTexts: Record<string, string>;
}
