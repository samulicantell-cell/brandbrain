import { brainFromFiles } from "../brain/load.ts";
import type { Brain } from "../brain/types.ts";

const te = new TextEncoder();

/** "The same brief without the brain": neutral defaults, no voice, no claims. Used beside every sample as the proof. */
export function plainBrain(displayName = "Without a brain"): Brain {
  const files = new Map<string, Uint8Array>();
  files.set("brand.md", te.encode(`# ${displayName}\n\nGeneric defaults, no brand rules.\n\n## Hard rules\n${Array.from({ length: 10 }, (_, i) => `${i + 1}. Default ${i + 1}.`).join("\n")}\n`));
  files.set("tokens.json", te.encode(JSON.stringify({
    color: { white: { $type: "color", $value: "#FFFFFF" }, black: { $type: "color", $value: "#111111" }, grey: { $type: "color", $value: "#6B7280" }, blue: { $type: "color", $value: "#2563EB" }, role: { background: { $type: "color", $value: "{color.white}" }, text: { $type: "color", $value: "{color.black}" }, accent: { $type: "color", $value: "{color.blue}" }, action: { $type: "color", $value: "{color.blue}" } } },
    typography: { heading: { $type: "fontFamily", $value: ["Inter", "system-ui", "sans-serif"] }, body: { $type: "fontFamily", $value: ["Inter", "system-ui", "sans-serif"] }, scale: { $type: "dimension", $value: { xs: "12px", sm: "14px", md: "16px", lg: "22px", xl: "32px", xxl: "48px" } } },
    space: { unit: { $type: "dimension", $value: "8px" } },
    radius: { card: { $type: "dimension", $value: "8px" }, button: { $type: "dimension", $value: "6px" } },
  })));
  files.set("meta.json", te.encode(JSON.stringify({ name: "plain", display_name: displayName, languages: ["en", "fi", "sv"], status: "published", version: 1, sources: [], confidence: {} })));
  files.set("facts/claims.json", te.encode("[]"));
  return brainFromFiles(files);
}
