import { newContext } from "../renderer/browser.ts";
import type { ComputedStyles } from "./deterministic.ts";

/**
 * Render the first page with its stylesheets in Chromium and read computed styles: body colours, heading/body
 * fonts, and the most frequent link/button colours. Network is blocked except the given CSS, which is inlined.
 */
export async function computedStyles(html: string, css: { url: string; text: string }[], _baseUrl: string): Promise<ComputedStyles | null> {
  const ctx = await newContext(1280, 900);
  try {
    await ctx.route("**/*", (route) => route.abort());
    const page = await ctx.newPage();
    const inline = css.map((c) => `<style data-src="${c.url}">${c.text.replace(/<\/style/gi, "<\\/style")}</style>`).join("\n");
    const doc = html.replace(/<link\s[^>]*rel=["'][^"']*stylesheet[^"']*["'][^>]*>/gi, "").replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<\/head>/i, `${inline}</head>`);
    await page.setContent(doc.includes("<head>") ? doc : `<head>${inline}</head>${doc}`, { waitUntil: "domcontentloaded" });
    return (await page.evaluate(() => {
      const cs = (el: Element) => getComputedStyle(el);
      const count = (sel: string, prop: "color" | "backgroundColor") => {
        const m = new Map<string, number>();
        for (const el of document.querySelectorAll(sel)) {
          const v = cs(el)[prop];
          if (!v || v === "rgba(0, 0, 0, 0)" || v === "transparent") continue;
          m.set(v, (m.get(v) ?? 0) + 1);
        }
        return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
      };
      const firstFont = (sel: string) => {
        const el = document.querySelector(sel);
        return el ? cs(el).fontFamily.split(",")[0]!.trim().replace(/^["']|["']$/g, "") : undefined;
      };
      let bodyBg = cs(document.body).backgroundColor;
      if (bodyBg === "rgba(0, 0, 0, 0)" || bodyBg === "transparent") bodyBg = cs(document.documentElement).backgroundColor;
      if (bodyBg === "rgba(0, 0, 0, 0)" || bodyBg === "transparent") bodyBg = "rgb(255, 255, 255)";
      return {
        bodyBackground: bodyBg,
        bodyColor: cs(document.body).color,
        headingFont: firstFont("h1") ?? firstFont("h2"),
        bodyFont: firstFont("p") ?? firstFont("body"),
        actionColors: [...count("button, .btn, [class*='button'], a.button, input[type='submit']", "backgroundColor"), ...count("a", "color")],
        headingColors: count("h1, h2", "color"),
      };
    })) as ComputedStyles;
  } catch {
    return null;
  } finally {
    await ctx.close();
  }
}
