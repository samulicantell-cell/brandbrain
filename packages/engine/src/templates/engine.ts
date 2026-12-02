/**
 * Minimal, deterministic template language for layout.html:
 *   {{path}}            escaped text        {{{path}}}        raw HTML (only for renderer-produced snippets)
 *   {{#if path}}…{{/if}}  {{#unless path}}…{{/unless}}  {{#each path}}…{{this}} {{@index}} {{@first}} {{@last}}…{{/each}}
 * No logic beyond that: templates stay reviewable and the output is a pure function of its inputs.
 */
export type Scope = Record<string, unknown>;

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function lookup(scope: Scope[], path: string): unknown {
  if (path === "this") return scope[scope.length - 1]!.this ?? scope[scope.length - 1];
  const [head, ...rest] = path.split(".");
  for (let i = scope.length - 1; i >= 0; i--) {
    const s = scope[i]!;
    if (head! in s) {
      let v: unknown = s[head!];
      for (const k of rest) v = v && typeof v === "object" ? (v as Record<string, unknown>)[k] : undefined;
      return v;
    }
  }
  return undefined;
}

const truthy = (v: unknown) => (Array.isArray(v) ? v.length > 0 : Boolean(v));

export function renderTemplate(src: string, data: Scope): string {
  return renderBlock(src, [data]);
}

function renderBlock(src: string, scope: Scope[]): string {
  let out = "";
  let i = 0;
  while (i < src.length) {
    const open = src.indexOf("{{", i);
    if (open < 0) {
      out += src.slice(i);
      break;
    }
    out += src.slice(i, open);
    const close = src.indexOf("}}", open);
    if (close < 0) throw new Error("unclosed {{");
    const tag = src.slice(open + 2, close).trim();
    if (tag.startsWith("#")) {
      const [kind, path] = tag.slice(1).split(/\s+/) as [string, string];
      const endTag = `{{/${kind}}}`;
      const end = findMatchingEnd(src, close + 2, `{{#${kind}`, endTag);
      const inner = src.slice(close + 2, end);
      const v = lookup(scope, path);
      if (kind === "if" && truthy(v)) out += renderBlock(inner, scope);
      else if (kind === "unless" && !truthy(v)) out += renderBlock(inner, scope);
      else if (kind === "each" && Array.isArray(v)) {
        v.forEach((item, idx) => {
          const itemScope: Scope =
            item && typeof item === "object" ? { ...(item as Scope), this: item } : { this: item };
          out += renderBlock(inner, [...scope, { ...itemScope, "@index": idx, "@first": idx === 0, "@last": idx === v.length - 1, "@n": idx + 1 }]);
        });
      }
      i = end + endTag.length;
      continue;
    }
    if (tag.startsWith("{") && src[close + 2] === "}") {
      const v = lookup(scope, tag.slice(1).trim());
      out += v == null ? "" : String(v);
      i = close + 3;
      continue;
    }
    const v = lookup(scope, tag);
    out += v == null ? "" : escapeHtml(String(v));
    i = close + 2;
  }
  return out;
}

function findMatchingEnd(src: string, from: number, openTag: string, endTag: string): number {
  let depth = 1;
  let i = from;
  while (depth > 0) {
    const nextOpen = src.indexOf(openTag, i);
    const nextEnd = src.indexOf(endTag, i);
    if (nextEnd < 0) throw new Error(`missing ${endTag}`);
    if (nextOpen >= 0 && nextOpen < nextEnd) {
      depth++;
      i = nextOpen + openTag.length;
    } else {
      depth--;
      i = nextEnd + (depth === 0 ? 0 : endTag.length);
    }
  }
  return i;
}
