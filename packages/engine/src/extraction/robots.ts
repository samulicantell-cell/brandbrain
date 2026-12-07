/** Minimal robots.txt: Disallow/Allow for `*` and for our agent, longest match wins. */
export interface Robots {
  allows(path: string): boolean;
  crawlDelay?: number;
}

export const USER_AGENT = "BrandBrainBot/0.1 (+https://brandbrain.dev/bot)";

export function parseRobots(text: string, agent = "brandbrainbot"): Robots {
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[]; delay?: number }[] = [];
  let cur: (typeof groups)[number] | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.split("#")[0]!.trim();
    if (!line) continue;
    const i = line.indexOf(":");
    if (i < 0) continue;
    const key = line.slice(0, i).trim().toLowerCase();
    const value = line.slice(i + 1).trim();
    if (key === "user-agent") {
      if (!cur || cur.rules.length) {
        cur = { agents: [], rules: [] };
        groups.push(cur);
      }
      cur.agents.push(value.toLowerCase());
    } else if (cur && (key === "disallow" || key === "allow")) {
      if (value) cur.rules.push({ allow: key === "allow", path: value });
      else if (key === "disallow") cur.rules.push({ allow: true, path: "/" });
    } else if (cur && key === "crawl-delay") cur.delay = Number(value) || undefined;
  }
  const mine = groups.find((g) => g.agents.some((a) => agent.startsWith(a) && a !== "*")) ?? groups.find((g) => g.agents.includes("*"));
  const rules = mine?.rules ?? [];
  return {
    crawlDelay: mine?.delay,
    allows(path: string) {
      let best: { allow: boolean; len: number } | null = null;
      for (const r of rules) {
        const re = new RegExp(`^${r.path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$")}`);
        if (re.test(path) && (!best || r.path.length > best.len)) best = { allow: r.allow, len: r.path.length };
      }
      return best ? best.allow : true;
    },
  };
}
