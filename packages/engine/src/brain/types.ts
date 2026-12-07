export type Confidence = "confirmed" | "high" | "medium" | "low";
export type Language = "fi" | "sv" | "en";

export interface Claim {
  claim: string;
  source_url: string;
  quote?: string;
  retrieved_at: string;
  confidence: Confidence;
  numbers?: string[];
  language?: Language;
}

export interface NameEntry {
  canonical: string;
  kind?: string;
  never_translate?: boolean;
  inflections?: Record<string, string>;
  misspellings?: string[];
}
export interface Names {
  brand: string;
  names: NameEntry[];
}

export interface Meta {
  name: string;
  display_name: string;
  domain?: string;
  fictional?: boolean;
  languages: Language[];
  status: "draft" | "published";
  verified?: boolean;
  version: number;
  sources: { kind: string; url?: string; file?: string; by?: string; date?: string }[];
  confidence: Record<string, Confidence>;
  open_points?: string[];
  distinctive_assets?: { name: string; description: string }[];
  imagery?: string;
  logo?: { primary?: string; on_dark?: string; clear_space?: string; min_size_px?: number };
  [k: string]: unknown;
}

export interface Terms {
  glossary?: Record<string, string>;
  banned?: string[];
  spellings?: Record<string, string>;
}

/** A brain is a folder. In memory: every file as bytes, plus the parsed core. */
export interface Brain {
  slug: string;
  files: Map<string, Uint8Array>;
  brandMd: string;
  tokens: Record<string, unknown>;
  meta: Meta;
  claims: Claim[];
  names: Names | null;
  terms: Terms | null;
  voice: Partial<Record<Language, string>>;
}

export const CORE_FILES = ["brand.md", "tokens.json"] as const;
