// Product search and relevance ranking, ported unchanged from the old store.js
// so results come back in the same order customers are used to.

export type Searchable = { id: number; name: string; cat: string; summary: string; out: boolean };
type Indexed = { n: string[]; h: string[]; c: string[]; d: Set<string> };

export const tok = (s: string) => String(s).toLowerCase().replace(/&/g, " ").split(/[^a-z0-9]+/).filter(Boolean);
const headOf = (n: string) => String(n).split(/\s[|–]\s|\s-\s/)[0];

const index = new WeakMap<Searchable, Indexed>();
const ix = (p: Searchable) => {
  let i = index.get(p);
  if (!i) {
    i = { n: tok(p.name), h: tok(headOf(p.name)), c: tok(p.cat), d: new Set(tok(p.summary)) };
    index.set(p, i);
  }
  return i;
};

const wIn = (w: string, p: Searchable) => {
  const i = ix(p);
  return (
    i.n.some((t) => t.startsWith(w)) ||
    i.c.some((t) => t.startsWith(w)) ||
    i.d.has(w) ||
    i.d.has(w + "s") ||
    (w.length >= 5 && [...i.d].some((t) => t.startsWith(w)))
  );
};

export const matchQ = (p: Searchable, q: string) => {
  const ws = tok(q);
  return ws.length > 0 && ws.every((w) => wIn(w, p));
};

export const relScore = (p: Searchable, q: string) => {
  if (!q) return 0;
  const i = ix(p);
  const n = p.name.toLowerCase(), ws = tok(q);
  return (
    (n.startsWith(q) && !/[a-z0-9]/.test(n.charAt(q.length)) ? 40 : 0) +
    ws.filter((w) => i.n.some((t) => t === w || t === w + "s")).length * 15 +
    ws.filter((w) => i.h.some((t) => t === w)).length * 20 +
    ws.filter((w) => i.h.some((t) => t.startsWith(w))).length * 10 +
    ws.filter((w) => i.n.some((t) => t.startsWith(w))).length * 5 +
    ws.filter((w) => i.c.some((t) => t.startsWith(w))).length * 25 +
    ws.reduce((a, w) => {
      const k = i.n.findIndex((t) => t.startsWith(w));
      return a + (k < 0 ? 0 : Math.max(0, 12 - k));
    }, 0) +
    (p.out ? -3 : 0)
  );
};
