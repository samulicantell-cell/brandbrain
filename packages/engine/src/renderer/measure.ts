/** Runs inside the page: measure every data-slot element. Serialised, so it must be self-contained. */
export interface SlotMetrics {
  slot: string;
  kind: string;
  tag: string;
  text: string;
  lines: number;
  lastLineWords: number;
  overflow: boolean;
  box: { x: number; y: number; w: number; h: number };
  page: number;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  fontWeight: number;
  color: string;
  background: string;
  image?: { naturalW: number; naturalH: number; renderedW: number; renderedH: number; kind: string; alt: string | null; on: string | null };
}
export interface LayoutReport {
  width: number;
  height: number;
  pages: number;
  slots: SlotMetrics[];
  /** hex colours actually painted (text and backgrounds of measured elements) */
  colors: string[];
}

export const MEASURE_SCRIPT = `(() => {
  const root = document.querySelector('.bb-page');
  const sheets = [...document.querySelectorAll('.bb-sheet')];
  const pageH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bb-w')) ? parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bb-h')) : root.getBoundingClientRect().height;
  const bg = (el) => {
    let e = el;
    while (e) {
      const c = getComputedStyle(e).backgroundColor;
      if (c && c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') return c;
      e = e.parentElement;
    }
    return 'rgb(255, 255, 255)';
  };
  const lineCount = (el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const rects = [...range.getClientRects()].filter(r => r.width > 0 && r.height > 0);
    const tops = [];
    for (const r of rects) { const t = Math.round(r.top); if (!tops.some(x => Math.abs(x - t) < r.height * 0.5)) tops.push(t); }
    return tops.length;
  };
  const lastLineWords = (el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let lastTop = null; let words = 0;
    const nodes = []; let n; while ((n = walker.nextNode())) nodes.push(n);
    for (const node of nodes) {
      const text = node.textContent; let i = 0;
      const re = /\\S+/g; let m;
      while ((m = re.exec(text))) {
        const r = document.createRange(); r.setStart(node, m.index); r.setEnd(node, m.index + m[0].length);
        const rect = r.getClientRects()[0]; if (!rect) continue;
        const t = Math.round(rect.top);
        if (lastTop === null || Math.abs(t - lastTop) > rect.height * 0.5) { lastTop = t; words = 1; } else words++;
      }
    }
    return words;
  };
  const colors = new Set();
  const slots = [];
  for (const el of document.querySelectorAll('[data-slot]')) {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const img = el.tagName === 'IMG' ? el : el.querySelector('img, .bb-wordmark');
    const sheet = el.closest('.bb-sheet');
    const page = sheet ? sheets.indexOf(sheet) + 1 : 1;
    const pageTop = sheet ? sheet.getBoundingClientRect().top : root.getBoundingClientRect().top;
    const metrics = {
      slot: el.getAttribute('data-slot'), kind: el.getAttribute('data-kind') || '', tag: el.tagName.toLowerCase(),
      text: (el.innerText || '').trim(), lines: el.tagName === 'IMG' || el.getAttribute('data-kind') === 'logo' ? 0 : lineCount(el),
      lastLineWords: el.getAttribute('data-kind') === 'headline' ? lastLineWords(el) : 0,
      overflow: el.scrollHeight > el.clientHeight + Math.max(2, 0.35 * (parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2)) || el.scrollWidth > el.clientWidth + 1,
      box: { x: r.left, y: r.top - pageTop, w: r.width, h: r.height }, page,
      fontFamily: cs.fontFamily, fontSize: parseFloat(cs.fontSize), lineHeight: parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2,
      fontWeight: parseInt(cs.fontWeight, 10), color: cs.color, background: bg(el),
    };
    if (img) {
      const ir = img.getBoundingClientRect();
      metrics.image = { naturalW: img.naturalWidth || 0, naturalH: img.naturalHeight || 0, renderedW: ir.width, renderedH: ir.height, kind: img.getAttribute('data-image') || img.getAttribute('data-logo') || 'img', alt: img.getAttribute('alt'), on: img.getAttribute('data-on') };
      if (img.tagName === 'IMG' && img.getAttribute('data-natural')) { const [w, h] = img.getAttribute('data-natural').split('x').map(Number); if (w && h) { metrics.image.naturalW = w; metrics.image.naturalH = h; } }
    }
    colors.add(cs.color); colors.add(metrics.background);
    slots.push(metrics);
  }
  // painted backgrounds of large blocks too
  for (const el of document.querySelectorAll('.bb-page *')) { const c = getComputedStyle(el).backgroundColor; if (c && c !== 'rgba(0, 0, 0, 0)') colors.add(c); const bc = getComputedStyle(el).borderTopColor; if (parseFloat(getComputedStyle(el).borderTopWidth) > 0) colors.add(bc); }
  const rr = root.getBoundingClientRect();
  return { width: rr.width, height: sheets.length ? pageH : rr.height, pages: Math.max(1, sheets.length), slots, colors: [...colors] };
})()`;
