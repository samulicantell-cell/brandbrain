export interface BrainSummary { id: string; slug: string; display_name: string; version: number; verified: boolean; languages: string[] }
export interface SlotDef { id: string; type: string; required: boolean; max_chars?: number; max_lines?: number; min_items?: number; max_items?: number; description?: string }
export interface TemplateSummary { id: string; name: string; description?: string; export: "png" | "pdf"; formats: { id: string; width: number; height: number; unit: string }[]; slots: SlotDef[]; variants: string[] }
export interface Finding { id: string; severity: "block" | "warn" | "autofix"; location: string; message: string; fix?: string }
export interface Report { findings: Finding[]; blocks: number; warns: number; autofixes: number; fixedTexts: Record<string, string> }
export interface StoredVariant { id: string; variant: string; slots: Record<string, unknown>; report: Report; html: string; pages: number }
export interface Run { id: string; brainId: string; brainSlug: string; brainVersion: number; template: string; formatId: string; lang: "fi" | "sv" | "en"; brief: string; writer: string; variants: StoredVariant[] }
